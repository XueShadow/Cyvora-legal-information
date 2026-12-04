import { describe, expect, it } from "vitest";
import {
  missingRecipientError,
  safeNotificationErrorCode,
  shouldTerminalFailure,
  validateWorkerDatabaseConfig,
} from "@/lib/notification-policy";

describe("notification policy", () => {
  it("terminates only at the maximum attempt count", () => {
    expect(shouldTerminalFailure(4)).toBe(false);
    expect(shouldTerminalFailure(5)).toBe(true);
    expect(shouldTerminalFailure(6)).toBe(true);
  });

  it("returns safe operational error codes", () => {
    expect(safeNotificationErrorCode(new Error("EAUTH"))).toBe("EAUTH");
    expect(safeNotificationErrorCode(new Error("SMTP_PASSWORD=secret"))).toBe("SMTP_ERROR");
  });

  it("distinguishes missing feedback and security recipients", () => {
    expect(missingRecipientError("feedback")).toBe("MISSING_FEEDBACK_RECIPIENT");
    expect(missingRecipientError("security")).toBe("MISSING_SECURITY_RECIPIENT");
  });

  it("requires a dedicated worker URL and TLS", () => {
    expect(validateWorkerDatabaseConfig(undefined, "true")).toBe("missing");
    expect(validateWorkerDatabaseConfig(
      "postgresql://cyvora_worker_login:secret@localhost/cyvora",
      "false",
    )).toBe("invalid");
    expect(validateWorkerDatabaseConfig(
      "postgresql://postgres:secret@localhost/cyvora",
      "true",
    )).toBe("invalid");
    expect(validateWorkerDatabaseConfig(
      "postgresql://postgres.projectref:secret@pooler.supabase.com/cyvora",
      "true",
    )).toBe("invalid");
    expect(validateWorkerDatabaseConfig(
      "postgresql://cyvora_worker_login.projectref:secret@pooler.supabase.com/cyvora?sslmode=require",
      "true",
    )).toBe("configured");
    expect(validateWorkerDatabaseConfig(
      "postgresql://cyvora_worker_login:secret@localhost/cyvora?sslmode=disable",
      "true",
    )).toBe("invalid");
    expect(validateWorkerDatabaseConfig(
      "postgresql://cyvora_worker_login:secret@localhost/cyvora",
      "true",
    )).toBe("configured");
    expect(validateWorkerDatabaseConfig(
      "postgresql://cyvora_website_worker_login:secret@localhost/cyvora",
      "true",
    )).toBe("invalid");
  });
});
