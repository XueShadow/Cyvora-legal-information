import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { z } from "zod";

type RateLimitResult = "allowed" | "limited" | "unavailable";
export type FeedbackChannel = "feedback" | "security" | "csp";

const redisConfigSchema = z.object({
  url: z.string().refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }),
  token: z.string().min(1),
});

function hasTrustedClientAddressConfiguration(): boolean {
  if (process.env.NODE_ENV === "development" && process.env.TRUSTED_PROXY !== "true") {
    return true;
  }
  if (process.env.TRUSTED_PROXY !== "true") return false;

  const rawHops = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (!rawHops || !/^\d+$/.test(rawHops)) return false;
  const hops = Number(rawHops);
  return Number.isInteger(hops) && hops >= 1 && hops <= 10;
}

export function isFeedbackRateLimitConfigured(): boolean {
  return redisConfigSchema.safeParse({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  }).success && hasTrustedClientAddressConfiguration();
}

export async function checkRedisConnectivity(): Promise<boolean> {
  const config = redisConfigSchema.safeParse({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
  if (!config.success) return false;
  try {
    const redis = new Redis(config.data);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Redis timeout")), 3_000);
      timeout.unref?.();
    });
    try {
      await Promise.race([redis.ping(), timeoutPromise]);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
    return true;
  } catch {
    return false;
  }
}

export function resolveClientAddress(request: Request): string | null {
  if (process.env.TRUSTED_PROXY !== "true") {
    return process.env.NODE_ENV === "development"
      ? "127.0.0.1"
      : null;
  }

  const rawHops = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (!rawHops) return null;
  if (!/^\d+$/.test(rawHops)) return null;
  const hops = Number(rawHops);
  if (!Number.isInteger(hops) || hops < 1 || hops > 10) return null;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded === null) return null;
  const candidates = forwarded.split(",").map((part) => part.trim());
  if (candidates.some((item) => item.length === 0) || candidates.length <= hops) return null;
  if (!candidates.every((item) => isIP(item))) return null;
  const candidate = candidates[candidates.length - hops - 1];
  return candidate && isIP(candidate) ? candidate : null;
}

export async function checkFeedbackRateLimit(
  request: Request,
  channel: FeedbackChannel = "feedback",
): Promise<RateLimitResult> {
  const config = redisConfigSchema.safeParse({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
  const address = resolveClientAddress(request);
  if (!config.success || !address) return "unavailable";

  const addressKey = createHmac("sha256", config.data.token).update(address).digest("hex");
  const limiter = new Ratelimit({
    redis: new Redis(config.data),
    limiter: Ratelimit.slidingWindow(5, "1 h"),
    prefix: `cyvora:website-${channel}`,
    analytics: false,
  });

  try {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Redis timeout")), 3_000);
      timeout.unref?.();
    });
    let result;
    try {
      result = await Promise.race([limiter.limit(addressKey), timeoutPromise]);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
    return result.success ? "allowed" : "limited";
  } catch (error) {
    console.error("Cyvora feedback rate-limit service failed.", error instanceof Error ? error.name : "UnknownError");
    return "unavailable";
  }
}
