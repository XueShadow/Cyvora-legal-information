import nodemailer from "nodemailer";
import { z } from "zod";
import type { FeedbackSubmission } from "@/lib/feedback/schema";
import type { FeedbackChannel } from "@/lib/feedback/rate-limit";
import { readSmtpConfiguration } from "./smtp-config.mjs";
import { resolveEmailDeliveryPolicy } from "@/lib/deployment-policy.mjs";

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
  const deliveryPolicy = resolveEmailDeliveryPolicy(process.env);
  if (deliveryPolicy.state === "blocked") {
    return { state: "missing" };
  }
  const smtp = readSmtpConfiguration(process.env);
  if (smtp.invalid.length) return { state: "invalid" };
  if (smtp.missing.length) return { state: "missing" };
  if (!smtp.config) return { state: "invalid" };

  const recipientValue = channel === "security"
    ? process.env.SECURITY_REPORT_TO_EMAIL
    : process.env.FEEDBACK_TO_EMAIL;
  const to = parseEmail(recipientValue);
  if (!to) return recipientValue?.trim() ? { state: "invalid" } : { state: "missing" };

  return {
    state: "configured",
    config: {
      ...smtp.config,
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
  if (resolveEmailDeliveryPolicy(process.env).state === "blocked") {
    throw new Error("Email delivery is unavailable in this environment.");
  }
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
