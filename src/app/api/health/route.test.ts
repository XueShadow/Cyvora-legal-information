import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getDatabaseConfig = vi.hoisted(() => vi.fn());
const checkDatabaseHealth = vi.hoisted(() => vi.fn());
const checkRedisConnectivity = vi.hoisted(() => vi.fn());
const getFeedbackMailConfig = vi.hoisted(() => vi.fn());
const checkNotificationWorkerHealth = vi.hoisted(() => vi.fn());

vi.mock("@/lib/database", () => ({
  getDatabaseConfig,
  checkDatabaseHealth,
  checkNotificationWorkerHealth,
}));
vi.mock("@/lib/feedback/rate-limit", () => ({ checkRedisConnectivity }));
vi.mock("@/lib/feedback/mail", () => ({ getFeedbackMailConfig }));

import { GET } from "@/app/api/health/route";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  getDatabaseConfig.mockReturnValue({ state: "missing" });
  checkRedisConnectivity.mockResolvedValue(false);
  checkNotificationWorkerHealth.mockResolvedValue(false);
  getFeedbackMailConfig.mockImplementation((channel: "feedback" | "security") =>
    channel === "feedback"
      ? { state: "missing" }
      : { state: "missing" },
  );
});

describe("GET /api/health", () => {
  it("returns safe unavailable status when database configuration is missing", async () => {
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      checks: {
        website: "ready",
        database: "missing",
      },
    });
  });

  it("returns degraded when database is ready but external services are missing", async () => {
    getDatabaseConfig.mockReturnValue({
      state: "configured",
      url: "postgresql://cyvora_website_runtime:secret@localhost/cyvora",
    });
    checkDatabaseHealth.mockResolvedValue(true);
    checkRedisConnectivity.mockResolvedValue(true);
    checkNotificationWorkerHealth.mockResolvedValue(false);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "degraded" });
  });

  it("cannot report ready when the notification worker is unconfigured", async () => {
    getDatabaseConfig.mockReturnValue({
      state: "configured",
      url: "postgresql://cyvora_website_runtime:secret@localhost/cyvora",
    });
    checkDatabaseHealth.mockResolvedValue(true);
    checkRedisConnectivity.mockResolvedValue(true);
    getFeedbackMailConfig.mockImplementation(() => ({ state: "configured" }));
    checkNotificationWorkerHealth.mockResolvedValue(false);

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "degraded",
      checks: {
        notificationWorker: "unconfigured",
      },
    });
  });

  it("reports ready only when every required dependency is ready", async () => {
    getDatabaseConfig.mockReturnValue({
      state: "configured",
      url: "postgresql://cyvora_website_runtime:secret@localhost/cyvora",
    });
    checkDatabaseHealth.mockResolvedValue(true);
    checkRedisConnectivity.mockResolvedValue(true);
    getFeedbackMailConfig.mockImplementation(() => ({ state: "configured" }));
    checkNotificationWorkerHealth.mockResolvedValue(true);

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ready",
      checks: {
        website: "ready",
        database: "ready",
        redis: "ready",
        notificationWorker: "ready",
        smtp: { feedback: "configured", security: "configured" },
      },
    });
  });

  it("evaluates every dependency combination without exposing internal values", async () => {
    for (let mask = 0; mask < 32; mask++) {
      const databaseReady = Boolean(mask & 1);
      const redisReady = Boolean(mask & 2);
      const feedbackReady = Boolean(mask & 4);
      const securityReady = Boolean(mask & 8);
      const workerReady = Boolean(mask & 16);

      getDatabaseConfig.mockReturnValue(databaseReady
        ? { state: "configured", url: "postgresql://cyvora_website_runtime:fixture@localhost/cyvora" }
        : { state: "missing" });
      checkDatabaseHealth.mockResolvedValue(databaseReady);
      checkRedisConnectivity.mockResolvedValue(redisReady);
      getFeedbackMailConfig.mockImplementation((channel: "feedback" | "security") =>
        (channel === "feedback" ? feedbackReady : securityReady)
          ? { state: "configured" }
          : { state: "missing" },
      );
      checkNotificationWorkerHealth.mockResolvedValue(workerReady);

      const response = await GET();
      const body = await response.json();
      const expectedReady = databaseReady && redisReady && feedbackReady &&
        securityReady && workerReady;
      expect(body.status).toBe(expectedReady
        ? "ready"
        : (!databaseReady || !redisReady ? "unavailable" : "degraded"));
      expect(JSON.stringify(body)).not.toContain("fixture");
      expect(JSON.stringify(body)).not.toContain("postgresql:");
    }
  });
});
