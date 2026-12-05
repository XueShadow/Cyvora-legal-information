import { afterEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
const close = vi.hoisted(() => vi.fn());
const createTransport = vi.hoisted(() => vi.fn(() => ({ sendMail, close })));

vi.mock("nodemailer", () => ({
  default: { createTransport },
}));

import {
  getFeedbackMailConfig,
  sendFeedbackEmail,
  type FeedbackMailConfig,
} from "@/lib/feedback/mail";

const feedbackConfig: FeedbackMailConfig = {
  host: "smtp.example.test",
  port: 587,
  secure: false,
  user: "sender",
  password: "secret",
  from: "feedback@example.test",
  to: "support@example.test",
  channel: "feedback",
};

const securityConfig: FeedbackMailConfig = {
  ...feedbackConfig,
  to: "security@example.test",
  channel: "security",
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("sendFeedbackEmail", () => {
  it("blocks direct transport calls with missing deployment markers", async () => {
    vi.stubEnv("DEPLOYMENT_ENV", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "");

    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "Small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-MISSING")).rejects.toThrow("unavailable");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("allows a direct transport call with explicit production delivery settings", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEPLOYMENT_ENV", "production");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "production");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "false");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    sendMail.mockResolvedValue({ accepted: ["support@example.test"], rejected: [] });

    await sendFeedbackEmail({
      category: "suggestion",
      subject: "Small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-PRODUCTION");

    expect(createTransport).toHaveBeenCalledOnce();
    expect(sendMail).toHaveBeenCalledOnce();
  });

  it("blocks production delivery when NODE_ENV contradicts deployment identity", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEPLOYMENT_ENV", "production");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "production");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "false");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");

    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "Small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-CONTRADICTORY")).rejects.toThrow("unavailable");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("blocks direct transport calls in staging and creates no transporter", async () => {
    vi.stubEnv("DEPLOYMENT_ENV", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "true");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");

    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "Small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-DIRECT")).rejects.toThrow("unavailable");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("blocks direct transport calls when staging delivery override is enabled", async () => {
    vi.stubEnv("DEPLOYMENT_ENV", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "true");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "true");

    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "Small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-DIRECT")).rejects.toThrow("unavailable");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("routes security reports to the distinct configured mailbox", async () => {
    sendMail.mockResolvedValue({ accepted: ["security@example.test"], rejected: [] });

    await sendFeedbackEmail({
      category: "security_report",
      subject: "Concern",
      description: "A non-sensitive security summary for the operator.",
    }, securityConfig, "CVR-0123456789ABCDEF0123456789ABCDEF");

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "security@example.test",
        subject: expect.stringContaining("CVR-0123456789ABCDEF0123456789ABCDEF"),
        text: expect.stringContaining("Reference: CVR-0123456789ABCDEF0123456789ABCDEF"),
      }),
    );
    expect(sendMail.mock.calls[0]?.[0]).not.toHaveProperty("attachments");
  });

  it("sends ordinary product feedback only to the support mailbox", async () => {
    sendMail.mockResolvedValue({ accepted: ["support@example.test"], rejected: [] });

    await sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This would make the application easier to understand.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF");

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "support@example.test" }),
    );
  });

  it("treats a refused recipient as a delivery failure", async () => {
    sendMail.mockResolvedValue({ accepted: [], rejected: ["support@example.test"] });

    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This would make the application easier to understand.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF")).rejects.toThrow(
      "did not accept the message",
    );
  });

  it("fails safely on SMTP authentication errors", async () => {
    sendMail.mockRejectedValue(new Error("EAUTH"));
    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF")).rejects.toThrow("EAUTH");
  });

  it("fails safely on SMTP timeout and partial acceptance", async () => {
    sendMail.mockRejectedValue(new Error("ETIMEDOUT"));
    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF")).rejects.toThrow("ETIMEDOUT");

    sendMail.mockResolvedValue({ accepted: [], rejected: [] });
    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF")).rejects.toThrow(
      "did not accept",
    );
  });

  it("closes the SMTP transport after both successful and failed sends", async () => {
    sendMail.mockResolvedValue({ accepted: ["support@example.test"], rejected: [] });
    await sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF");
    expect(close).toHaveBeenCalledTimes(1);

    close.mockClear();
    sendMail.mockRejectedValue(new Error("SMTP failure"));
    await expect(sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF")).rejects.toThrow("SMTP failure");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("configures transport timeouts and TLS 1.2", async () => {
    sendMail.mockResolvedValue({ accepted: ["support@example.test"], rejected: [] });
    await sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This is a valid feedback description.",
    }, feedbackConfig, "CVR-0123456789ABCDEF0123456789ABCDEF");
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      secure: false,
      requireTLS: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      tls: { minVersion: "TLSv1.2" },
      disableFileAccess: true,
      disableUrlAccess: true,
    }));
  });
});

describe("getFeedbackMailConfig", () => {
  it("allows explicit production delivery only with a consistent production policy", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEPLOYMENT_ENV", "production");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "production");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "false");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_SECURE", "false");
    vi.stubEnv("SMTP_USER", "sender");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "feedback@example.test");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "support@example.test");
    vi.stubEnv("SECURITY_REPORT_TO_EMAIL", "security@example.test");

    expect(getFeedbackMailConfig("feedback").state).toBe("configured");

    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "true");
    expect(getFeedbackMailConfig("feedback").state).toBe("missing");
  });

  it("fails closed when deployment or stage markers are missing or contradictory", () => {
    vi.stubEnv("DEPLOYMENT_ENV", "production");
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "false");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_SECURE", "false");
    vi.stubEnv("SMTP_USER", "sender");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "feedback@example.test");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "support@example.test");
    vi.stubEnv("SECURITY_REPORT_TO_EMAIL", "security@example.test");
    expect(getFeedbackMailConfig("feedback").state).toBe("missing");

    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "production");
    vi.stubEnv("DEPLOYMENT_ENV", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "false");
    expect(getFeedbackMailConfig("feedback").state).toBe("missing");
  });

  it("fails closed for staging non-delivery even if SMTP values remain in the process", () => {
    vi.stubEnv("NOTIFICATION_WORKER_STAGE", "staging");
    vi.stubEnv("NOTIFICATION_WORKER_NON_DELIVERY", "true");
    vi.stubEnv("NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY", "false");
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_SECURE", "false");
    vi.stubEnv("SMTP_USER", "sender");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "feedback@example.test");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "support@example.test");
    vi.stubEnv("SECURITY_REPORT_TO_EMAIL", "security@example.test");

    expect(getFeedbackMailConfig("feedback").state).toBe("missing");
    expect(getFeedbackMailConfig("security").state).toBe("missing");
  });

  it("requires and selects the mailbox for the requested channel independently", () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_SECURE", "false");
    vi.stubEnv("SMTP_USER", "sender");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "feedback@example.test");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "support@example.test");
    vi.stubEnv("SECURITY_REPORT_TO_EMAIL", "");

    expect(getFeedbackMailConfig("feedback")).toMatchObject({
      state: "configured",
      config: { to: "support@example.test", channel: "feedback" },
    });
    expect(getFeedbackMailConfig("security").state).toBe("missing");

    vi.stubEnv("SECURITY_REPORT_TO_EMAIL", "security@example.test");
    expect(getFeedbackMailConfig("security")).toMatchObject({
      state: "configured",
      config: { to: "security@example.test", channel: "security" },
    });
  });

  it("rejects malformed SMTP settings and recipients without sending mail", () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.test/path");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_SECURE", "false");
    vi.stubEnv("SMTP_USER", "sender");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "feedback@example.test");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "support@example.test");
    vi.stubEnv("SECURITY_REPORT_TO_EMAIL", "security@example.test");

    expect(getFeedbackMailConfig("feedback").state).toBe("invalid");

    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "not-an-email");
    expect(getFeedbackMailConfig("feedback").state).toBe("invalid");
  });
});
