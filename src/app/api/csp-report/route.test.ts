import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkFeedbackRateLimit = vi.hoisted(() => vi.fn());

vi.mock("@/lib/feedback/rate-limit", () => ({ checkFeedbackRateLimit }));

import { POST } from "@/app/api/csp-report/route";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  checkFeedbackRateLimit.mockResolvedValue("allowed");
});

describe("POST /api/csp-report", () => {
  it("accepts a bounded CSP report without storing or logging it", async () => {
    const response = await POST(new Request("http://localhost/api/csp-report", {
      method: "POST",
      headers: {
        "content-type": "application/csp-report",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify({
        "csp-report": {
          "document-uri": "http://localhost:3000/",
          "blocked-uri": "http://evil.example/script.js",
          "violated-directive": "script-src",
        },
      }),
    }));

    expect(response.status).toBe(204);
    expect(checkFeedbackRateLimit).toHaveBeenCalledWith(expect.any(Request), "csp");
  });

  it("rejects malformed reports and cross-origin reports", async () => {
    const malformed = await POST(new Request("http://localhost/api/csp-report", {
      method: "POST",
      headers: { "content-type": "application/csp-report" },
      body: "{",
    }));
    expect(malformed.status).toBe(400);

    const crossOrigin = await POST(new Request("http://localhost/api/csp-report", {
      method: "POST",
      headers: {
        "content-type": "application/csp-report",
        origin: "https://evil.example",
      },
      body: "{}",
    }));
    expect(crossOrigin.status).toBe(403);
  });

  it("fails closed when CSP report rate limiting is unavailable", async () => {
    checkFeedbackRateLimit.mockResolvedValue("unavailable");
    const response = await POST(new Request("http://localhost/api/csp-report", {
      method: "POST",
      headers: { "content-type": "application/csp-report" },
      body: "{}",
    }));
    expect(response.status).toBe(503);
  });
});
