import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isFeedbackRateLimitConfigured,
  resolveClientAddress,
} from "@/lib/feedback/rate-limit";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("feedback rate-limit configuration", () => {
  it("requires Upstash URL and token", () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    expect(isFeedbackRateLimitConfigured()).toBe(false);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "ftp://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    expect(isFeedbackRateLimitConfigured()).toBe(false);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    expect(isFeedbackRateLimitConfigured()).toBe(true);
  });

  it("does not trust forwarding headers unless a trusted proxy is explicitly enabled", () => {
    vi.stubEnv("TRUSTED_PROXY", "false");
    const request = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });
    expect(resolveClientAddress(request)).toBeNull();
  });

  it("uses the configured hop and rejects malformed forwarding headers", () => {
    vi.stubEnv("TRUSTED_PROXY", "true");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");

    const request = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-forwarded-for": "198.51.100.20, 203.0.113.10" },
    });
    expect(resolveClientAddress(request)).toBe("203.0.113.10");

    const malformed = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-forwarded-for": "unknown, 203.0.113.10" },
    });
    expect(resolveClientAddress(malformed)).toBe("203.0.113.10");

    vi.stubEnv("TRUSTED_PROXY_HOPS", "0");
    expect(resolveClientAddress(request)).toBeNull();
  });
});
