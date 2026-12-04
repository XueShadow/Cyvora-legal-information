import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkFeedbackRateLimit = vi.hoisted(() => vi.fn());
const getFeedbackMailConfig = vi.hoisted(() => vi.fn());
const sendFeedbackEmail = vi.hoisted(() => vi.fn());
const getDatabaseConfig = vi.hoisted(() => vi.fn());
const persistSubmission = vi.hoisted(() => vi.fn());
const updateSubmissionNotification = vi.hoisted(() => vi.fn());

vi.mock("@/lib/feedback/rate-limit", () => ({ checkFeedbackRateLimit }));
vi.mock("@/lib/feedback/mail", () => ({ getFeedbackMailConfig, sendFeedbackEmail }));
vi.mock("@/lib/database", () => ({
  getDatabaseConfig,
  persistSubmission,
  updateSubmissionNotification,
}));

import { POST } from "@/app/api/security-report/route";

function requestWith(body: string) {
  return new Request("http://localhost/api/security-report", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      "x-forwarded-for": "192.0.2.20",
      "content-length": String(new TextEncoder().encode(body).length),
    },
    body,
  });
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  getDatabaseConfig.mockReturnValue({ state: "configured", url: "postgresql://test:test@localhost/test" });
  persistSubmission.mockImplementation(async (
    _channel: string,
    _submission: unknown,
    reference: string,
  ) => ({ id: "00000000-0000-0000-0000-000000000001", reference, created: true }));
  updateSubmissionNotification.mockResolvedValue(undefined);
});

describe("POST /api/security-report", () => {
  it("rejects missing private mail configuration without persisting a report", async () => {
    getFeedbackMailConfig.mockReturnValue({ state: "missing" });
    checkFeedbackRateLimit.mockResolvedValue("allowed");

    const response = await POST(requestWith(JSON.stringify({
      category: "security_report",
      subject: "Disclosure",
      description: "This report must not be stored while private email delivery is unavailable.",
    })));

    expect(response.status).toBe(503);
    expect(persistSubmission).not.toHaveBeenCalled();
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
    expect(updateSubmissionNotification).not.toHaveBeenCalled();
  });

  it("uses a separate security mail destination and rate-limit bucket", async () => {
    const mailConfig = {
      state: "configured" as const,
      config: {
        host: "smtp.example.test",
        port: 587,
        secure: false,
        user: "sender",
        password: "not-a-real-password",
        from: "security@example.test",
        to: "restricted-security@example.test",
        channel: "security" as const,
      },
    };
    getFeedbackMailConfig.mockReturnValue(mailConfig);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    sendFeedbackEmail.mockResolvedValue(undefined);

    const response = await POST(requestWith(JSON.stringify({
      category: "security_report",
      subject: "Disclosure",
      description: "A private security report with enough detail for initial review.",
    })));

    expect(response.status).toBe(200);
    expect(getFeedbackMailConfig).toHaveBeenCalledWith("security");
    expect(checkFeedbackRateLimit).toHaveBeenCalledWith(expect.any(Request), "security");
    expect(sendFeedbackEmail).toHaveBeenCalledWith(
      expect.objectContaining({ category: "security_report" }),
      mailConfig.config,
      expect.stringMatching(/^CVR-[0-9A-F]{32}$/),
    );
    expect(await response.json()).toMatchObject({
      status: "persisted",
      delivery: "accepted",
      reference: expect.stringMatching(/^CVR-[0-9A-F]{32}$/),
    });
  });

  it("rejects non-security categories", async () => {
    getFeedbackMailConfig.mockReturnValue({
      state: "configured",
      config: { to: "restricted-security@example.test" },
    });
    checkFeedbackRateLimit.mockResolvedValue("allowed");

    const response = await POST(requestWith(JSON.stringify({
      category: "bug_report",
      subject: "A bug",
      description: "A product bug submitted to the wrong reporting channel.",
    })));

    expect(response.status).toBe(400);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });
});
