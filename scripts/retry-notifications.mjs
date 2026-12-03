import nodemailer from "nodemailer";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error("DATABASE_URL is not configured.");
  process.exit(2);
}
const required = [
  "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASSWORD",
  "FEEDBACK_FROM_EMAIL", "FEEDBACK_TO_EMAIL",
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
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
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

try {
  const result = await pool.query(`
    SELECT n.id, n.channel, n.public_reference,
           f.subject AS feedback_subject, f.description AS feedback_description,
           f.reply_email AS feedback_reply_email,
           s.subject AS security_subject, s.description AS security_description,
           s.reply_email AS security_reply_email
    FROM website_submission_notifications n
    LEFT JOIN website_feedback_submissions f ON f.id=n.feedback_submission_id
    LEFT JOIN website_security_reports s ON s.id=n.security_report_id
    WHERE n.status IN ('pending','failed')
      AND n.attempts < 5
      AND n.updated_at < NOW() - INTERVAL '15 minutes'
    ORDER BY n.updated_at
    LIMIT 25
  `);

  let accepted = 0;
  for (const row of result.rows) {
    const isSecurity = row.channel === "security";
    const recipient = isSecurity
      ? process.env.SECURITY_REPORT_TO_EMAIL
      : process.env.FEEDBACK_TO_EMAIL;
    if (!recipient?.trim()) continue;
    const subject = isSecurity ? row.security_subject : row.feedback_subject;
    const description = isSecurity ? row.security_description : row.feedback_description;
    const replyEmail = isSecurity ? row.security_reply_email : row.feedback_reply_email;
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
        `UPDATE website_submission_notifications
         SET status='accepted', attempts=attempts+1, updated_at=NOW(), last_error_code=NULL
         WHERE id=$1`,
        [row.id],
      );
      accepted++;
    } catch (error) {
      await pool.query(
        `UPDATE website_submission_notifications
         SET status='failed', attempts=attempts+1, updated_at=NOW(),
             last_error_code=$2
         WHERE id=$1`,
        [row.id, error instanceof Error ? error.name : "SMTP_ERROR"],
      );
    }
  }
  console.log(`Notification retry completed: ${accepted} accepted.`);
} finally {
  await pool.end();
}
