import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isFeedbackRateLimitConfigured,
  resolveClientAddress,
} from "@/lib/feedback/rate-limit";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("feedback rate-limit configuration", () => {
  it("requires HTTPS Upstash settings and a trusted client-address source", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    expect(isFeedbackRateLimitConfigured()).toBe(false);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "ftp://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    expect(isFeedbackRateLimitConfigured()).toBe(false);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "http://redis.example");
    expect(isFeedbackRateLimitConfigured()).toBe(false);

    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    expect(isFeedbackRateLimitConfigured()).toBe(false);
    vi.stubEnv("TRUSTED_PROXY", "true");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    expect(isFeedbackRateLimitConfigured()).toBe(true);
  });

  it("allows local loopback limiting during development with Upstash configured", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("TRUSTED_PROXY", "false");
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
    expect(resolveClientAddress(request)).toBe("198.51.100.20");

    const malformed = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-forwarded-for": "198.51.100.20, unknown" },
    });
    expect(resolveClientAddress(malformed)).toBeNull();

    vi.stubEnv("TRUSTED_PROXY_HOPS", "0");
    expect(resolveClientAddress(request)).toBeNull();
  });

  it("supports IPv6 and multiple trusted proxies", () => {
    vi.stubEnv("TRUSTED_PROXY", "true");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "2");

    const request = new Request("https://cyvora.example/api/feedback", {
      headers: {
        "x-forwarded-for": "2001:db8::1, 198.51.100.20, 203.0.113.10",
      },
    });
    expect(resolveClientAddress(request)).toBe("2001:db8::1");
  });

  it("rejects empty forwarding elements and malformed IPs", () => {
    vi.stubEnv("TRUSTED_PROXY", "true");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");

    for (const value of [
      "198.51.100.20,,203.0.113.10",
      "198.51.100.20, ",
      "not-an-ip,203.0.113.10",
      "999.999.999.999,203.0.113.10",
    ]) {
      const request = new Request("https://cyvora.example/api/feedback", {
        headers: { "x-forwarded-for": value },
      });
      expect(resolveClientAddress(request)).toBeNull();
    }
  });

  it("handles spoofed prefixes according to the trusted-hop boundary", () => {
    vi.stubEnv("TRUSTED_PROXY", "true");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");

    const request = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-forwarded-for": "198.51.100.50, 198.51.100.20, 203.0.113.10" },
    });
    expect(resolveClientAddress(request)).toBe("198.51.100.20");
  });

  it("fails closed for missing hop configuration and ignores alternate client-IP headers", () => {
    vi.stubEnv("TRUSTED_PROXY", "true");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");
    expect(resolveClientAddress(new Request("https://cyvora.example/api/feedback"))).toBeNull();

    const alternateHeader = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-real-ip": "192.0.2.44" },
    });
    expect(resolveClientAddress(alternateHeader)).toBeNull();

    vi.stubEnv("TRUSTED_PROXY_HOPS", "");
    const forwarded = new Request("https://cyvora.example/api/feedback", {
      headers: { "x-forwarded-for": "198.51.100.20, 203.0.113.10" },
    });
    expect(resolveClientAddress(forwarded)).toBeNull();
  });
});
