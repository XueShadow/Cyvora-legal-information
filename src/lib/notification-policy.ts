import {
  WORKER_DATABASE_LOGIN_ROLE,
  isExpectedDatabaseLoginRole,
  isPrivilegedDatabaseIdentity,
} from "@/lib/database-identity.mjs";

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

export function validateWorkerDatabaseConfig(
  databaseWorkerUrl: string | undefined,
  databaseWorkerSsl: string | undefined,
): "configured" | "missing" | "invalid" {
  if (!databaseWorkerUrl?.trim()) return "missing";
  if (databaseWorkerSsl !== "true") return "invalid";
  try {
    const parsed = new URL(databaseWorkerUrl);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol)) return "invalid";
    if (!parsed.hostname || !parsed.username || !parsed.password || !parsed.pathname.slice(1)) {
      return "invalid";
    }
    if (isPrivilegedDatabaseIdentity(parsed.username) ||
        !isExpectedDatabaseLoginRole(parsed.username, WORKER_DATABASE_LOGIN_ROLE) ||
        parsed.searchParams.get("sslmode")?.toLowerCase() === "disable") {
      return "invalid";
    }
    return "configured";
  } catch {
    return "invalid";
  }
}
