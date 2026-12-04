import nodemailer from "nodemailer";
import { z } from "zod";
import type { FeedbackSubmission } from "@/lib/feedback/schema";
import type { FeedbackChannel } from "@/lib/feedback/rate-limit";

const emailSchema = z.email();

export type FeedbackMailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
  to: string;
  channel: FeedbackChannel;
};

export type MailConfigResult =
  | { state: "configured"; config: FeedbackMailConfig }
  | { state: "missing" | "invalid" };

function parseEmail(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  const parsed = emailSchema.safeParse(value.trim());
  return parsed.success ? parsed.data : null;
}

export function getFeedbackMailConfig(channel: FeedbackChannel = "feedback"): MailConfigResult {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const from = parseEmail(process.env.FEEDBACK_FROM_EMAIL);
  const to = parseEmail(
    channel === "security"
      ? process.env.SECURITY_REPORT_TO_EMAIL
      : process.env.FEEDBACK_TO_EMAIL,
  );
  const portRaw = process.env.SMTP_PORT?.trim();
  const secureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();

  if (!host || /[\u0000-\u001f\u007f]/.test(host) ||
      !user || !password || !from || !to || !portRaw || !secureRaw) {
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
      to,
      channel,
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
  reference: string,
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: { user: config.user, pass: config.password },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  try {
    const result = await transporter.sendMail({
      from: config.from,
      to: config.to,
      replyTo: submission.replyEmail || undefined,
      subject: `[Cyvora ${config.channel} ${reference}] ${submission.subject}`,
      text: config.channel === "security"
        ? `Reference: ${reference}\n\nA private security report is stored. Review the restricted database record; do not place report details in public channels.`
        : `Reference: ${reference}\n\n${formatEmailBody(submission)}`,
    });
    const accepted = result.accepted ?? [];
    const rejected = result.rejected ?? [];
    if (
      !accepted.some((address) => address.toLowerCase() === config.to.toLowerCase()) ||
      rejected.some((address) => address.toLowerCase() === config.to.toLowerCase())
    ) {
      throw new Error("The configured feedback recipient did not accept the message.");
    }
  } finally {
    transporter.close();
  }
}
