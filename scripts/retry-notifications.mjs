import nodemailer from "nodemailer";
import pg from "pg";
import { readSmtpConfiguration } from "./smtp-config.mjs";
import {
  WORKER_DATABASE_LOGIN_ROLE,
  isExpectedDatabaseLoginRole,
  isPrivilegedDatabaseIdentity,
  normalizePostgresUrlForVerifiedTls,
  sameDatabaseLoginIdentity,
} from "../src/lib/database-identity.mjs";

const databaseUrl = process.env.DATABASE_WORKER_URL?.trim();
if (!databaseUrl) {
  console.error("DATABASE_WORKER_URL is not configured.");
  process.exit(2);
}
let verifiedDatabaseUrl;
try {
  const parsed = new URL(databaseUrl);
  verifiedDatabaseUrl = normalizePostgresUrlForVerifiedTls(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) ||
      !parsed.hostname || !parsed.username || !parsed.password || !parsed.pathname.slice(1) ||
      verifiedDatabaseUrl === null) {
    throw new Error("Invalid");
  }
  if (isPrivilegedDatabaseIdentity(parsed.username) ||
      !isExpectedDatabaseLoginRole(parsed.username, WORKER_DATABASE_LOGIN_ROLE)) {
    throw new Error("Unexpected identity");
  }
  const applicationUrl = process.env.DATABASE_URL?.trim();
  if (applicationUrl &&
      sameDatabaseLoginIdentity(new URL(applicationUrl).username, parsed.username)) {
    throw new Error("Shared identity");
  }
} catch {
  console.error("DATABASE_WORKER_URL is invalid or does not use the dedicated worker login identity.");
  process.exit(2);
}
if (process.env.DATABASE_WORKER_SSL !== "true") {
  console.error("DATABASE_WORKER_SSL must be true.");
  process.exit(2);
}
const smtpConfiguration = readSmtpConfiguration(process.env);
if (smtpConfiguration.missing.length) {
  console.error(
    `Notification retry is missing SMTP configuration: ${smtpConfiguration.missing.join(", ")}.`,
  );
  process.exit(2);
}
if (smtpConfiguration.invalid.length || !smtpConfiguration.config) {
  console.error("Notification retry SMTP configuration is invalid.");
  for (const message of smtpConfiguration.invalid) {
    console.error(`- ${message}`);
  }
  process.exit(2);
}
const smtp = smtpConfiguration.config;

const pool = new pg.Pool({
  connectionString: verifiedDatabaseUrl,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
  ssl: { rejectUnauthorized: true },
});
const transporter = nodemailer.createTransport({
  host: smtp.host,
  port: smtp.port,
  secure: smtp.secure,
  requireTLS: !smtp.secure,
  auth: { user: smtp.user, pass: smtp.password },
  tls: { minVersion: "TLSv1.2" },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
  disableFileAccess: true,
  disableUrlAccess: true,
});

function safeErrorCode(error) {
  const allowed = new Set([
    "ETIMEDOUT",
    "ECONNECTION",
    "ECONNECTIONRESET",
    "ECONNREFUSED",
    "EAUTH",
    "ESOCKET",
    "EENVELOPE",
    "SMTP_TIMEOUT",
    "MISSING_SECURITY_RECIPIENT",
    "MISSING_FEEDBACK_RECIPIENT",
  ]);
  const candidate = error && typeof error === "object" && "code" in error
    ? error.code
    : error instanceof Error
      ? error.message
      : null;
  if (typeof candidate === "string" && allowed.has(candidate)) return candidate;
  return "SMTP_ERROR";
}

let startedAt = null;
let runErrorCode = null;
let deliveryFailures = 0;

try {
  const privilegeResult = await pool.query(
    `SELECT
       has_function_privilege(current_user, 'public.cyvora_claim_notifications(integer)', 'EXECUTE') AS can_claim,
       has_function_privilege(current_user, 'public.cyvora_update_notification(character varying,character varying,character varying)', 'EXECUTE') AS can_update,
       has_function_privilege(current_user, 'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)', 'EXECUTE') AS can_heartbeat,
       has_function_privilege(current_user, 'public.cyvora_get_worker_health(integer)', 'EXECUTE') AS can_worker_health,
       has_function_privilege(current_user, 'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)', 'EXECUTE') AS can_persist_feedback,
       has_function_privilege(current_user, 'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)', 'EXECUTE') AS can_persist_security,
       EXISTS (
         SELECT 1
         FROM (VALUES
           ('public.website_feedback_submissions'),
           ('public.website_security_reports'),
           ('public.website_submission_notifications'),
           ('public.website_worker_heartbeat')
         ) AS private_tables(table_name)
         WHERE has_any_column_privilege(current_user, table_name, 'SELECT')
            OR has_any_column_privilege(current_user, table_name, 'INSERT')
            OR has_any_column_privilege(current_user, table_name, 'UPDATE')
            OR has_any_column_privilege(current_user, table_name, 'REFERENCES')
            OR has_table_privilege(current_user, table_name, 'DELETE')
            OR has_table_privilege(current_user, table_name, 'TRUNCATE')
            OR has_table_privilege(current_user, table_name, 'TRIGGER')
       ) AS has_direct_private_table_access`
  );
  const privileges = privilegeResult.rows[0];
  if (!privileges?.can_claim || !privileges?.can_update || !privileges?.can_heartbeat ||
      !privileges?.can_worker_health ||
      privileges?.can_persist_feedback || privileges?.can_persist_security ||
      privileges?.has_direct_private_table_access) {
    console.error("Notification worker database privileges are incorrect.");
    process.exit(2);
  }

  startedAt = new Date();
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
      ? process.env.SECURITY_REPORT_TO_EMAIL?.trim()
      : process.env.FEEDBACK_TO_EMAIL?.trim();
    if (!recipient?.trim()) {
      const errorCode = isSecurity
        ? "MISSING_SECURITY_RECIPIENT"
        : "MISSING_FEEDBACK_RECIPIENT";
      console.error("Notification recipient is not configured.", errorCode);
      await pool.query(
        `SELECT public.cyvora_update_notification($1,'failed',$2)`,
        [row.public_reference, errorCode],
      );
      runErrorCode ??= errorCode;
      deliveryFailures++;
      continue;
    }
    const subject = row.subject;
    const description = row.feedback_description;
    const replyEmail = row.reply_email;
    try {
      const sent = await transporter.sendMail({
        from: smtp.from,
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
      const errorCode = safeErrorCode(error);
      console.error("Notification SMTP attempt failed.", errorCode);
      await pool.query(
        `SELECT public.cyvora_update_notification($1,'failed',$2)`,
        [row.public_reference, errorCode],
      );
      runErrorCode ??= errorCode;
      deliveryFailures++;
    }
  }
  console.log(
    `Notification retry completed: ${accepted} SMTP-accepted, ${deliveryFailures} failed or unconfigured.`,
  );
  await pool.query(
    `SELECT public.cyvora_record_worker_heartbeat($1,$2,$3)`,
    [startedAt.toISOString(), new Date().toISOString(), runErrorCode],
  );
  if (deliveryFailures > 0) process.exitCode = 1;
} catch {
  const errorCode = "WORKER_ERROR";
  console.error("Notification retry failed.", errorCode);
  process.exitCode = 1;
  if (startedAt) {
    try {
      await pool.query(
        `SELECT public.cyvora_record_worker_heartbeat($1,$2,$3)`,
        [startedAt.toISOString(), new Date().toISOString(), errorCode],
      );
    } catch {
      console.error("Worker failure heartbeat could not be recorded.");
    }
  }
} finally {
  transporter.close();
  await pool.end();
}
