import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkDatabaseHealth = vi.hoisted(() => vi.fn());
const checkRedisConnectivity = vi.hoisted(() => vi.fn());
const isFeedbackRateLimitConfigured = vi.hoisted(() => vi.fn());
const getFeedbackMailConfig = vi.hoisted(() => vi.fn());
const checkNotificationWorkerHealth = vi.hoisted(() => vi.fn());
const checkWorkerObservability = vi.hoisted(() => vi.fn());

vi.mock("@/lib/database", () => ({
  checkDatabaseHealth,
  checkNotificationWorkerHealth,
  checkWorkerObservability,
}));
vi.mock("@/lib/feedback/rate-limit", () => ({
  checkRedisConnectivity,
  isFeedbackRateLimitConfigured,
}));
vi.mock("@/lib/feedback/mail", () => ({ getFeedbackMailConfig }));

import { GET } from "@/app/api/health/route";

const readyDatabase = {
  connection: "ready",
  tls: "enabled",
  schema: "ready",
  permissions: "ready",
};
const readyWorkerDatabase = {
  credentials: "configured",
  identity: "verified",
  tls: "enabled",
  connection: "ready",
  permissions: "ready",
};
const freshWorker = {
  state: "ready",
  lastExecution: "succeeded",
  lastCompletedAt: "2026-12-04T00:00:00.000Z",
  terminalFailures: 0,
};

function configureReadyDependencies() {
  checkDatabaseHealth.mockResolvedValue(readyDatabase);
  checkRedisConnectivity.mockResolvedValue(true);
  isFeedbackRateLimitConfigured.mockReturnValue(true);
  checkNotificationWorkerHealth.mockResolvedValue(readyWorkerDatabase);
  checkWorkerObservability.mockResolvedValue(freshWorker);
  getFeedbackMailConfig.mockReturnValue({ state: "configured" });
  vi.stubEnv("NOTIFICATION_WORKER_SCHEDULER", "true");
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  checkDatabaseHealth.mockResolvedValue({
    connection: "missing",
    tls: "enabled",
    schema: "not_checked",
    permissions: "not_checked",
  });
  checkRedisConnectivity.mockResolvedValue(false);
  isFeedbackRateLimitConfigured.mockReturnValue(false);
  checkNotificationWorkerHealth.mockResolvedValue({
    credentials: "missing",
    identity: "not_checked",
    tls: "disabled",
    connection: "not_checked",
    permissions: "not_checked",
  });
  checkWorkerObservability.mockResolvedValue({
    state: "unavailable",
    lastExecution: "unknown",
    lastCompletedAt: null,
    terminalFailures: null,
  });
  getFeedbackMailConfig.mockReturnValue({ state: "missing" });
  vi.stubEnv("NOTIFICATION_WORKER_SCHEDULER", "false");
});

describe("GET /api/health readiness", () => {
  it("returns unavailable when the application database is missing", async () => {
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      checks: {
        website: "alive",
        database: { connection: "missing", schema: "not_checked" },
      },
    });
  });

  it("does not report ready when application database privileges fail", async () => {
    configureReadyDependencies();
    checkDatabaseHealth.mockResolvedValue({ ...readyDatabase, permissions: "failed" });

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "degraded",
      checks: { database: { applicationPermissions: "failed" } },
    });
  });

  it("returns unavailable when Redis is unavailable", async () => {
    configureReadyDependencies();
    checkRedisConnectivity.mockResolvedValue(false);

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      checks: { redis: "unavailable" },
    });
  });

  it("does not report ready when feedback rate limiting is not configured", async () => {
    configureReadyDependencies();
    isFeedbackRateLimitConfigured.mockReturnValue(false);

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      checks: {
        redis: "ready",
        feedbackRateLimit: "unavailable",
      },
    });
  });

  it("returns degraded when SMTP is not configured without claiming full readiness", async () => {
    configureReadyDependencies();
    getFeedbackMailConfig.mockImplementation((channel: "feedback" | "security") =>
      channel === "feedback" ? { state: "missing" } : { state: "configured" },
    );

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "degraded",
      checks: { smtp: { feedback: "missing", security: "configured" } },
    });
  });

  it("distinguishes missing worker credentials and permission failures", async () => {
    configureReadyDependencies();
    checkNotificationWorkerHealth.mockResolvedValue({
      credentials: "missing",
      identity: "not_checked",
      tls: "disabled",
      connection: "not_checked",
      permissions: "not_checked",
    });
    const missingResponse = await GET();
    expect(missingResponse.status).toBe(503);
    expect(await missingResponse.json()).toMatchObject({
      checks: { notificationWorker: { credentials: "missing" } },
    });

    checkNotificationWorkerHealth.mockResolvedValue({
      ...readyWorkerDatabase,
      permissions: "failed",
    });
    const permissionResponse = await GET();
    expect(permissionResponse.status).toBe(503);
    expect(await permissionResponse.json()).toMatchObject({
      checks: { notificationWorker: { permissions: "failed" } },
    });
  });

  it("does not infer a live Cron Job from an unset scheduler assertion", async () => {
    configureReadyDependencies();
    vi.stubEnv("NOTIFICATION_WORKER_SCHEDULER", "false");

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "degraded",
      checks: {
        notificationWorker: {
          scheduler: "unconfigured",
          schedulerExecution: "not_independently_verified",
        },
      },
    });
  });

  it("reports stale and failed worker runs distinctly", async () => {
    configureReadyDependencies();
    checkWorkerObservability.mockResolvedValue({
      state: "stale",
      lastExecution: "unknown",
      lastCompletedAt: null,
      terminalFailures: null,
    });
    const staleResponse = await GET();
    expect(staleResponse.status).toBe(503);
    expect(await staleResponse.json()).toMatchObject({
      checks: { notificationWorker: { heartbeat: "stale", lastExecution: "unknown" } },
    });

    checkWorkerObservability.mockResolvedValue({
      ...freshWorker,
      lastExecution: "failed",
    });
    const failedResponse = await GET();
    expect(failedResponse.status).toBe(503);
    expect(await failedResponse.json()).toMatchObject({
      checks: { notificationWorker: { heartbeat: "ready", lastExecution: "failed" } },
    });
  });

  it("does not report staging non-delivery verification as a healthy worker run", async () => {
    configureReadyDependencies();
    checkWorkerObservability.mockResolvedValue({
      ...freshWorker,
      lastExecution: "non_delivery",
    });

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      checks: { notificationWorker: { heartbeat: "ready", lastExecution: "non_delivery" } },
    });
  });

  it("reports terminal notification failures without exposing error details", async () => {
    configureReadyDependencies();
    checkWorkerObservability.mockResolvedValue({
      ...freshWorker,
      terminalFailures: 2,
    });

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      checks: { notificationWorker: { terminalFailures: 2 } },
    });
  });

  it("reports ready only when every required dependency is ready", async () => {
    configureReadyDependencies();

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ready",
      checks: {
        website: "alive",
        database: {
          connection: "ready",
          tls: "enabled",
          schema: "ready",
          applicationPermissions: "ready",
        },
        redis: "ready",
        feedbackRateLimit: "configured",
        notificationWorker: {
          credentials: "configured",
          identity: "verified",
          databaseConnection: "ready",
          permissions: "ready",
          scheduler: "operator_configured",
          heartbeat: "ready",
          lastExecution: "succeeded",
          terminalFailures: 0,
        },
      },
    });
  });

  it("does not report worker readiness without verified identity and TLS", async () => {
    configureReadyDependencies();
    checkNotificationWorkerHealth.mockResolvedValue({
      ...readyWorkerDatabase,
      identity: "failed",
    });

    const identityResponse = await GET();
    expect(identityResponse.status).toBe(503);
    expect(await identityResponse.json()).toMatchObject({
      checks: { notificationWorker: { identity: "failed" } },
    });

    checkNotificationWorkerHealth.mockResolvedValue({
      ...readyWorkerDatabase,
      tls: "not_checked",
    });
    const tlsResponse = await GET();
    expect(tlsResponse.status).toBe(503);
    expect(await tlsResponse.json()).toMatchObject({
      checks: { notificationWorker: { tls: "not_checked" } },
    });
  });

  it("does not expose URLs, credentials, or internal exception text", async () => {
    configureReadyDependencies();
    getFeedbackMailConfig.mockReturnValue({ state: "invalid" });
    const response = await GET();
    const body = JSON.stringify(await response.json());
    expect(body).not.toContain("postgresql:");
    expect(body).not.toContain("smtp-password");
    expect(body).not.toContain("SQLSTATE");
  });
});
