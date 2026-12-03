import nodemailer from "nodemailer";
import { z } from "zod";
import type { FeedbackSubmission } from "@/lib/feedback/schema";

const emailSchema = z.email();

export type FeedbackMailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
  supportTo: string;
  securityTo: string;
};

export type MailConfigResult =
  | { state: "configured"; config: FeedbackMailConfig }
  | { state: "missing" | "invalid" };

function parseEmail(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  const parsed = emailSchema.safeParse(value.trim());
  return parsed.success ? parsed.data : null;
}

export function getFeedbackMailConfig(): MailConfigResult {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const from = parseEmail(process.env.FEEDBACK_FROM_EMAIL);
  const supportTo = parseEmail(process.env.FEEDBACK_TO_EMAIL);
  const securityTo = parseEmail(process.env.SECURITY_REPORT_TO_EMAIL);
  const portRaw = process.env.SMTP_PORT?.trim();
  const secureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();

  if (!host || !user || !password || !from || !supportTo || !securityTo || !portRaw || !secureRaw) {
    return { state: "missing" };
  }
  if (!/^\d+$/.test(portRaw) || !["true", "false"].includes(secureRaw)) {
    return { state: "invalid" };
  }

  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { state: "invalid" };

  return {
    state: "configured",
    config: {
      host,
      port,
      secure: secureRaw === "true",
      user,
      password,
      from,
      supportTo,
      securityTo,
    },
  };
}

function formatEmailBody(submission: FeedbackSubmission): string {
  const category = submission.category.replaceAll("_", " ");
  const details = [
    `Category: ${category}`,
    `Subject: ${submission.subject}`,
    `Reply email: ${submission.replyEmail || "Not provided"}`,
    `App version: ${submission.appVersion || "Not provided"}`,
    `Android version: ${submission.androidVersion || "Not provided"}`,
    `Device model: ${submission.deviceModel || "Not provided"}`,
    `Rating: ${submission.rating ?? "Not provided"}`,
    "",
    "Description:",
    submission.description,
  ];
  return details.join("\n");
}

export async function sendFeedbackEmail(
  submission: FeedbackSubmission,
  config: FeedbackMailConfig,
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: { user: config.user, pass: config.password },
    tls: { minVersion: "TLSv1.2" },
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  await transporter.sendMail({
    from: config.from,
    to: submission.category === "security_report" ? config.securityTo : config.supportTo,
    replyTo: submission.replyEmail || undefined,
    subject: `[Cyvora website] ${submission.category.replaceAll("_", " ")}: ${submission.subject}`,
    text: formatEmailBody(submission),
  });
}
