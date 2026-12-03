import { afterEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
const createTransport = vi.hoisted(() => vi.fn(() => ({ sendMail })));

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
});

describe("getFeedbackMailConfig", () => {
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
});
