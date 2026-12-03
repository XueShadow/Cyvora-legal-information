import { afterEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
const createTransport = vi.hoisted(() => vi.fn(() => ({ sendMail })));

vi.mock("nodemailer", () => ({
  default: { createTransport },
}));

import { sendFeedbackEmail, type FeedbackMailConfig } from "@/lib/feedback/mail";

const config: FeedbackMailConfig = {
  host: "smtp.example.test",
  port: 587,
  secure: false,
  user: "sender",
  password: "secret",
  from: "feedback@example.test",
  supportTo: "support@example.test",
  securityTo: "security@example.test",
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("sendFeedbackEmail", () => {
  it("routes security reports to the distinct configured mailbox", async () => {
    sendMail.mockResolvedValue({ messageId: "test-message" });

    await sendFeedbackEmail({
      category: "security_report",
      subject: "Concern",
      description: "A non-sensitive security summary for the operator.",
    }, config);

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "security@example.test" }),
    );
    expect(sendMail.mock.calls[0]?.[0]).not.toHaveProperty("attachments");
  });

  it("sends ordinary product feedback only to the support mailbox", async () => {
    sendMail.mockResolvedValue({ messageId: "test-message" });

    await sendFeedbackEmail({
      category: "suggestion",
      subject: "A small idea",
      description: "This would make the application easier to understand.",
    }, config);

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "support@example.test" }),
    );
  });
});
