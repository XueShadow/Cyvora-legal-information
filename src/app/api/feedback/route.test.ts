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

import { POST } from "@/app/api/feedback/route";

const configuredMail = {
  state: "configured" as const,
  config: {
    host: "smtp.example.test",
    port: 587,
    secure: false,
    user: "sender",
    password: "not-a-real-password",
    from: "feedback@example.test",
    to: "support@example.test",
    channel: "feedback",
  },
};

function requestWith(body: string, contentType = "application/json") {
  return new Request("http://localhost/api/feedback", {
    method: "POST",
    headers: {
      "content-type": contentType,
      origin: "http://localhost:3000",
      "x-forwarded-for": "192.0.2.10",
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

describe("POST /api/feedback", () => {
  it("refuses cross-origin submissions", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    const request = new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://other.example",
        "content-length": "2",
      },
      body: "{}",
    });

    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(checkFeedbackRateLimit).not.toHaveBeenCalled();
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });

  it("rejects missing SMTP configuration without persisting or confirming a submission", async () => {
    getFeedbackMailConfig.mockReturnValue({ state: "missing" });
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    const response = await POST(requestWith(JSON.stringify({
      category: "suggestion",
      subject: "A useful improvement",
      description: "This must not be stored while email delivery is unavailable.",
    })));

    expect(response.status).toBe(503);
    expect(persistSubmission).not.toHaveBeenCalled();
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
    expect(updateSubmissionNotification).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({
      error: "Email delivery is unavailable. No submission was stored; please try again later.",
    });
  });

  it("fails closed when persistent database configuration is missing", async () => {
    getDatabaseConfig.mockReturnValue({ state: "missing" });
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    const response = await POST(requestWith(JSON.stringify({
      category: "suggestion",
      subject: "A useful improvement",
      description: "This submission must not be reported successful without storage.",
    })));

    expect(response.status).toBe(503);
    expect(persistSubmission).not.toHaveBeenCalled();
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });

  it("rejects malformed or out-of-contract submissions", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    const response = await POST(requestWith(JSON.stringify({
      category: "bug_report",
      subject: "A short issue",
      description: "Not enough",
      extra: "unexpected",
    })));

    expect(response.status).toBe(400);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });

  it("returns a reference only after ordinary feedback mail is accepted", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    sendFeedbackEmail.mockResolvedValue(undefined);
    const response = await POST(requestWith(JSON.stringify({
      category: "suggestion",
      subject: "A useful improvement",
      description: "This is a non-sensitive product suggestion with enough detail.",
      replyEmail: "",
      appVersion: "",
      androidVersion: "",
      deviceModel: "",
      rating: null,
      website: "",
    })));

    expect(response.status).toBe(200);
    expect(sendFeedbackEmail).toHaveBeenCalledWith(
      expect.objectContaining({ category: "suggestion" }),
      configuredMail.config,
      expect.stringMatching(/^CVR-[0-9A-F]{32}$/),
    );
    expect(await response.json()).toMatchObject({
      status: "persisted",
      delivery: "accepted",
      reference: expect.stringMatching(/^CVR-[0-9A-F]{32}$/),
    });
  });

  it("does not accept security reports through the general feedback route", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    const response = await POST(requestWith(JSON.stringify({
      category: "security_report",
      subject: "A security concern",
      description: "This security report belongs in the separate private channel.",
    })));

    expect(response.status).toBe(400);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });

  it("rejects honeypot submissions", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    const response = await POST(requestWith(JSON.stringify({
      category: "suggestion",
      subject: "A useful improvement",
      description: "This is a non-sensitive product suggestion with enough detail.",
      website: "spam.example",
    })));

    expect(response.status).toBe(400);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });

  it("does not return a success response when rate limiting is unavailable", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("unavailable");
    const response = await POST(requestWith("{}"));

    expect(response.status).toBe(503);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });

  it("does not return a success response when mail delivery fails", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    sendFeedbackEmail.mockRejectedValue(new Error("SMTP unavailable"));
    const response = await POST(requestWith(JSON.stringify({
      category: "suggestion",
      subject: "A useful improvement",
      description: "I would like to suggest this improvement to the product.",
    })));

    expect(response.status).toBe(202);
    expect(await response.json()).toMatchObject({
      status: "persisted",
      delivery: "failed",
    });
  });

  it("logs notification status persistence errors without exposing exception details", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    sendFeedbackEmail.mockResolvedValue(undefined);
    updateSubmissionNotification.mockRejectedValue(
      new Error("database URL and password must not be logged"),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await POST(requestWith(JSON.stringify({
      category: "suggestion",
      subject: "A useful improvement",
      description: "This is a non-sensitive product suggestion with enough detail.",
    })));

    expect(response.status).toBe(200);
    expect(errorSpy).toHaveBeenCalledWith(
      "Cyvora feedback notification status update failed.",
      "Error",
    );
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("password");
  });

  it("rejects oversized requests before reading the body", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    const request = new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: { "content-length": "20000" },
      body: "{}",
    });

    const response = await POST(request);

    expect(response.status).toBe(413);
    expect(checkFeedbackRateLimit).not.toHaveBeenCalled();
  });

  it("bounds the streamed body when content-length is absent", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    const response = await POST(new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify({
        category: "suggestion",
        subject: "A useful improvement",
        description: "x".repeat(17_000),
      }),
    }));

    expect(response.status).toBe(413);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
  });
});
