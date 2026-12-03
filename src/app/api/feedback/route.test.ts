import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkFeedbackRateLimit = vi.hoisted(() => vi.fn());
const getFeedbackMailConfig = vi.hoisted(() => vi.fn());
const sendFeedbackEmail = vi.hoisted(() => vi.fn());

vi.mock("@/lib/feedback/rate-limit", () => ({ checkFeedbackRateLimit }));
vi.mock("@/lib/feedback/mail", () => ({ getFeedbackMailConfig, sendFeedbackEmail }));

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
    supportTo: "support@example.test",
    securityTo: "security@example.test",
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

  it("fails closed when email delivery is not configured", async () => {
    getFeedbackMailConfig.mockReturnValue({ state: "missing" });
    const response = await POST(requestWith("{}"));

    expect(response.status).toBe(503);
    expect(sendFeedbackEmail).not.toHaveBeenCalled();
    expect(checkFeedbackRateLimit).not.toHaveBeenCalled();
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

  it("routes valid security reports through the configured mail service", async () => {
    getFeedbackMailConfig.mockReturnValue(configuredMail);
    checkFeedbackRateLimit.mockResolvedValue("allowed");
    sendFeedbackEmail.mockResolvedValue(undefined);
    const response = await POST(requestWith(JSON.stringify({
      category: "security_report",
      subject: "A security concern",
      description: "This is a non-sensitive summary with enough detail.",
      replyEmail: "",
    })));

    expect(response.status).toBe(200);
    expect(sendFeedbackEmail).toHaveBeenCalledWith(
      expect.objectContaining({ category: "security_report" }),
      configuredMail.config,
    );
    expect(await response.json()).toEqual({ status: "submitted" });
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

    expect(response.status).toBe(502);
    expect(await response.json()).toHaveProperty("error");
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
});
