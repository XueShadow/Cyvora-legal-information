import nodemailer from "nodemailer";
import pg from "pg";

const databaseUrl = process.env.DATABASE_WORKER_URL?.trim();
if (!databaseUrl) {
  console.error("DATABASE_WORKER_URL is not configured.");
  process.exit(2);
}
try {
  const parsed = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) throw new Error("Invalid");
  if (["postgres", "supabase_admin", "service_role"].includes(parsed.username)) throw new Error("Privileged");
} catch {
  console.error("DATABASE_WORKER_URL is invalid or uses a privileged identity.");
  process.exit(2);
}
if (process.env.DATABASE_WORKER_SSL !== "true") {
  console.error("DATABASE_WORKER_SSL must be true.");
  process.exit(2);
}
const required = [
  "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASSWORD",
  "FEEDBACK_FROM_EMAIL",
];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error("Notification retry is missing required SMTP configuration.");
  process.exit(2);
}

const pool = new pg.Pool({
  connectionString: databaseUrl,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
  ssl: { rejectUnauthorized: true },
});
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST.trim(),
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === "true",
  requireTLS: process.env.SMTP_SECURE !== "true",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  tls: { minVersion: "TLSv1.2" },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
  disableFileAccess: true,
  disableUrlAccess: true,
});

function safeErrorCode(error) {
  if (error instanceof Error) {
    const allowed = new Set([
      "ETIMEDOUT",
      "ECONNECTION",
      "ECONNECTIONRESET",
      "ECONNREFUSED",
      "EAUTH",
      "ESOCKET",
      "Recipient not accepted",
      "SMTP_TIMEOUT",
    ]);
    if (allowed.has(error.message)) return error.message;
  }
  return "SMTP_ERROR";
}

try {
  const privilegeResult = await pool.query(
    `SELECT
       has_function_privilege(current_user, 'public.cyvora_claim_notifications(integer)', 'EXECUTE') AS can_claim,
       has_function_privilege(current_user, 'public.cyvora_update_notification(character varying,character varying,character varying)', 'EXECUTE') AS can_update,
       has_function_privilege(current_user, 'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)', 'EXECUTE') AS can_heartbeat,
       has_function_privilege(current_user, 'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)', 'EXECUTE') AS can_persist_feedback,
       has_function_privilege(current_user, 'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)', 'EXECUTE') AS can_persist_security`
  );
  const privileges = privilegeResult.rows[0];
  if (!privileges?.can_claim || !privileges?.can_update || !privileges?.can_heartbeat ||
      privileges?.can_persist_feedback || privileges?.can_persist_security) {
    console.error("Notification worker database privileges are incorrect.");
    process.exit(2);
  }

  const startedAt = new Date();
  await pool.query(
    `SELECT public.cyvora_record_worker_heartbeat($1,NULL,NULL)`,
    [startedAt.toISOString()],
  );

  const result = await pool.query(
    `SELECT notification_id, channel, public_reference, subject,
            reply_email, feedback_description
     FROM public.cyvora_claim_notifications(25)`,
  );

  let accepted = 0;
  for (const row of result.rows) {
    const isSecurity = row.channel === "security";
    const recipient = isSecurity
      ? process.env.SECURITY_REPORT_TO_EMAIL
      : process.env.FEEDBACK_TO_EMAIL;
    if (!recipient?.trim()) {
      await pool.query(
        `SELECT public.cyvora_update_notification($1,'failed',$2)`,
        [row.public_reference, isSecurity ? "MISSING_SECURITY_RECIPIENT" : "MISSING_FEEDBACK_RECIPIENT"],
      );
      continue;
    }
    const subject = row.subject;
    const description = row.feedback_description;
    const replyEmail = row.reply_email;
    try {
      const sent = await transporter.sendMail({
        from: process.env.FEEDBACK_FROM_EMAIL,
        to: recipient,
        replyTo: replyEmail || undefined,
        subject: `[Cyvora ${row.channel} ${row.public_reference}] ${subject}`,
        text: isSecurity
          ? `Reference: ${row.public_reference}\n\nA private security report is stored. Review the restricted database record; do not place report details in public channels.`
          : `Reference: ${row.public_reference}\n\n${description}`,
      });
      const ok = (sent.accepted || []).some((address) =>
        String(address).toLowerCase() === recipient.toLowerCase(),
      );
      if (!ok) throw new Error("Recipient not accepted");
      await pool.query(
        `SELECT public.cyvora_update_notification($1,'accepted',NULL)`,
        [row.public_reference],
      );
      accepted++;
    } catch (error) {
      await pool.query(
        `SELECT public.cyvora_update_notification($1,'failed',$2)`,
        [row.public_reference, safeErrorCode(error)],
      );
    }
  }
  console.log(`Notification retry completed: ${accepted} accepted.`);
  await pool.query(
    `SELECT public.cyvora_record_worker_heartbeat($1,$2,NULL)`,
    [startedAt.toISOString(), new Date().toISOString()],
  );
} finally {
  await pool.end();
}
