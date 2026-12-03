export const MAX_NOTIFICATION_ATTEMPTS = 5;

export type NotificationStatus =
  | "pending"
  | "accepted"
  | "failed"
  | "skipped"
  | "terminal_failure";

export function safeNotificationErrorCode(error: unknown): string {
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

export function shouldTerminalFailure(attempts: number): boolean {
  return Number.isInteger(attempts) && attempts >= MAX_NOTIFICATION_ATTEMPTS;
}

export function missingRecipientError(channel: "feedback" | "security"): string {
  return channel === "security"
    ? "MISSING_SECURITY_RECIPIENT"
    : "MISSING_FEEDBACK_RECIPIENT";
}
