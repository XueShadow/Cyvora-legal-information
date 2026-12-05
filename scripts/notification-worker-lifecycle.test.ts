import { describe, expect, it, vi } from "vitest";
import {
  createWorkerShutdownHandler,
  installWorkerShutdownHandlers,
  resolveNotificationWorkerMode,
  runNotificationWorker,
} from "./notification-worker-lifecycle.mjs";

const privileges = {
  can_claim: true,
  can_update: true,
  can_heartbeat: true,
  can_worker_health: true,
  can_persist_feedback: false,
  can_persist_security: false,
  has_direct_private_table_access: false,
};

function stagingWorkerUrl(username = "cyvora_worker_login.stagingref") {
  const url = new URL("postgresql://stage-db.example.test:5432/postgres");
  url.username = username;
  url.password = "fixture";
  return url.toString();
}

function productionWorkerUrl(username = "cyvora_worker_login.srpbpmbnfqkpaqijycqw") {
  const url = new URL("postgresql://aws-1-ap-south-1.pooler.supabase.com:5432/postgres");
  url.username = username;
  url.password = "fixture";
  return url.toString();
}

function productionWorkerEnvironment() {
  return {
    NODE_ENV: "production" as const,
    DEPLOYMENT_ENV: "production",
    DATABASE_WORKER_URL: productionWorkerUrl(),
    NOTIFICATION_WORKER_STAGE: "production",
    NOTIFICATION_WORKER_NON_DELIVERY: "false",
  };
}

function createWorkerMocks(queryResults: unknown[] = []) {
  const query = vi.fn();
  for (const result of queryResults) {
    if (result instanceof Error) query.mockRejectedValueOnce(result);
    else query.mockResolvedValueOnce(result);
  }
  const pool = { query, end: vi.fn().mockResolvedValue(undefined) };
  const transporter = { close: vi.fn(), sendMail: vi.fn() };
  const logger = {
    ...console,
    error: vi.fn(),
    info: vi.fn(),
    log: vi.fn(),
  };
  return { pool, transporter, logger };
}

describe("notification worker lifecycle", () => {
  it("records startup and successful completion heartbeats, then closes resources", async () => {
    const startedAt = new Date("2026-12-06T00:00:00.000Z");
    const completedAt = new Date("2026-12-06T00:01:00.000Z");
    const { pool, transporter, logger } = createWorkerMocks([
      { rows: [privileges] },
      { rows: [] },
      { rows: [] },
      { rows: [] },
    ]);

    const exitCode = await runNotificationWorker({
      pool,
      transporter,
      mode: "delivery",
      environment: productionWorkerEnvironment(),
      logger,
      now: vi.fn().mockReturnValueOnce(startedAt).mockReturnValueOnce(completedAt),
    });

    expect(exitCode).toBe(0);
    expect(pool.query).toHaveBeenCalledTimes(4);
    expect(pool.query.mock.calls[1][0]).toContain("cyvora_record_worker_heartbeat");
    expect(pool.query.mock.calls[1][1]).toEqual([startedAt.toISOString()]);
    expect(pool.query.mock.calls[2][0]).toContain("cyvora_claim_notifications");
    expect(pool.query.mock.calls[3][0]).toContain("cyvora_record_worker_heartbeat");
    expect(pool.query.mock.calls[3][1]).toEqual([
      startedAt.toISOString(),
      completedAt.toISOString(),
      null,
    ]);
    expect(transporter.close).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it("does not claim notifications when the startup heartbeat fails", async () => {
    const startedAt = new Date("2026-12-06T00:00:00.000Z");
    const { pool, transporter, logger } = createWorkerMocks([
      { rows: [privileges] },
      new Error("private startup failure"),
      new Error("private heartbeat failure"),
    ]);

    const exitCode = await runNotificationWorker({
      pool,
      transporter,
      mode: "delivery",
      environment: productionWorkerEnvironment(),
      logger,
      now: vi.fn().mockReturnValue(startedAt),
    });

    expect(exitCode).toBe(1);
    expect(pool.query).toHaveBeenCalledTimes(3);
    expect(pool.query.mock.calls[2][0]).toContain("cyvora_record_worker_heartbeat");
    expect(logger.error).toHaveBeenCalledWith(
      "Worker failure heartbeat could not be recorded.",
    );
    expect(logger.error.mock.calls.flat().join(" ")).not.toContain("private");
    expect(transporter.close).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it("records a failed execution in the completion heartbeat", async () => {
    const startedAt = new Date("2026-12-06T00:00:00.000Z");
    const completedAt = new Date("2026-12-06T00:01:00.000Z");
    const { pool, transporter, logger } = createWorkerMocks([
      { rows: [privileges] },
      { rows: [] },
      new Error("private claim failure"),
      { rows: [] },
    ]);

    const exitCode = await runNotificationWorker({
      pool,
      transporter,
      mode: "delivery",
      environment: productionWorkerEnvironment(),
      logger,
      now: vi.fn().mockReturnValueOnce(startedAt).mockReturnValueOnce(completedAt),
    });

    expect(exitCode).toBe(1);
    expect(pool.query.mock.calls[3][0]).toContain("cyvora_record_worker_heartbeat");
    expect(pool.query.mock.calls[3][1]).toEqual([
      startedAt.toISOString(),
      completedAt.toISOString(),
      "WORKER_ERROR",
    ]);
    expect(logger.error.mock.calls.flat().join(" ")).not.toContain("private");
    expect(transporter.close).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it("records non-delivery completion without claiming or sending notifications", async () => {
    const startedAt = new Date("2026-12-06T00:00:00.000Z");
    const completedAt = new Date("2026-12-06T00:01:00.000Z");
    const { pool, transporter, logger } = createWorkerMocks([
      { rows: [privileges] },
      { rows: [] },
      { rows: [] },
    ]);

    const exitCode = await runNotificationWorker({
      pool,
      transporter,
      mode: "non_delivery",
      environment: {
        NODE_ENV: "production",
        DEPLOYMENT_ENV: "staging",
        DATABASE_WORKER_URL: stagingWorkerUrl(),
        NOTIFICATION_WORKER_NON_DELIVERY: "true",
        NOTIFICATION_WORKER_STAGE: "staging",
        NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
        NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "stage-db.example.test",
        NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF: "stagingref",
      },
      logger,
      now: vi.fn().mockReturnValueOnce(startedAt).mockReturnValueOnce(completedAt),
    });

    expect(exitCode).toBe(0);
    expect(pool.query).toHaveBeenCalledTimes(3);
    expect(pool.query.mock.calls[1][0]).toContain("cyvora_record_worker_heartbeat");
    expect(pool.query.mock.calls[2][0]).toContain("cyvora_record_worker_heartbeat");
    expect(pool.query.mock.calls[2][1]).toEqual([
      startedAt.toISOString(),
      completedAt.toISOString(),
      "NON_DELIVERY",
    ]);
    const statements = pool.query.mock.calls.map(([statement]) => String(statement)).join(" ");
    expect(statements).not.toContain("FROM public.cyvora_claim_notifications");
    expect(statements).not.toContain("SELECT public.cyvora_update_notification");
    expect(transporter.sendMail).not.toHaveBeenCalled();
    expect(transporter.close).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it("accepts only explicit non-delivery mode for a verified staging target", () => {
    const staging = {
      NODE_ENV: "production",
      DEPLOYMENT_ENV: "staging",
      DATABASE_WORKER_URL: stagingWorkerUrl(),
      NOTIFICATION_WORKER_NON_DELIVERY: "true",
      NOTIFICATION_WORKER_STAGE: "staging",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
      NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "stage-db.example.test",
      NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF: "stagingref",
    };

    expect(resolveNotificationWorkerMode(staging)).toBe("non_delivery");
    for (const invalid of [
      { ...staging, NOTIFICATION_WORKER_STAGE: undefined },
      { ...staging, NOTIFICATION_WORKER_STAGE: "unknown" },
      { ...staging, NOTIFICATION_WORKER_NON_DELIVERY: undefined },
      { ...staging, NOTIFICATION_WORKER_NON_DELIVERY: "false" },
      {
        ...staging,
        NOTIFICATION_WORKER_NON_DELIVERY: "false",
        NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "true",
      },
      {
        ...staging,
        DATABASE_WORKER_URL: productionWorkerUrl("cyvora_worker_login.stagingref"),
        NOTIFICATION_WORKER_STAGING_DATABASE_HOST:
          "aws-1-ap-south-1.pooler.supabase.com",
      },
      {
        ...staging,
        DATABASE_WORKER_URL:
          stagingWorkerUrl("cyvora_worker_login.srpbpmbnfqkpaqijycqw"),
        NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF: "srpbpmbnfqkpaqijycqw",
      },
      {
        ...staging,
        NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "other-db.example.test",
      },
      {
        ...staging,
        NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF: "otherref",
      },
      {
        ...staging,
        NOTIFICATION_WORKER_STAGING_DATABASE_HOST:
          "aws-1-ap-south-1.pooler.supabase.com",
      },
      {
        ...staging,
        DATABASE_WORKER_URL: "not-a-url",
      },
      {
        ...staging,
        DATABASE_WORKER_URL:
          "postgresql://stage-db.example.test:5433/postgres",
      },
      {
        ...staging,
        DATABASE_WORKER_URL:
          "postgresql://stage-db.example.test:5432/wrong_database",
      },
      {
        ...staging,
        DEPLOYMENT_ENV: "production",
      },
    ]) {
      expect(resolveNotificationWorkerMode(invalid)).toBeNull();
    }

    const production = productionWorkerEnvironment();
    expect(resolveNotificationWorkerMode(production)).toBe("delivery");
    for (const [caseIndex, invalid] of [
      { ...production, NOTIFICATION_WORKER_STAGE: undefined },
      { ...production, NOTIFICATION_WORKER_STAGE: "unknown" },
      { ...production, NOTIFICATION_WORKER_NON_DELIVERY: undefined },
      { ...production, NOTIFICATION_WORKER_NON_DELIVERY: "true" },
      { ...production, DATABASE_WORKER_URL: stagingWorkerUrl() },
      { ...production, DATABASE_WORKER_URL: "postgresql:///postgres" },
      {
        ...production,
        DATABASE_WORKER_URL: productionWorkerUrl("cyvora_worker_login.otherref"),
      },
      {
        ...production,
        DATABASE_WORKER_URL:
          productionWorkerUrl("cyvora_app_login.srpbpmbnfqkpaqijycqw"),
      },
      {
        ...production,
        NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "stage-db.example.test",
      },
      { ...production, NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "true" },
      { ...production, DEPLOYMENT_ENV: "staging" },
      { ...production, NODE_ENV: "development" },
    ].entries()) {
      expect(resolveNotificationWorkerMode(invalid), `invalid production case ${caseIndex}`).toBeNull();
    }
    expect(resolveNotificationWorkerMode({})).toBeNull();
  });

  it("rejects an invalid or implicit mode before database or queue access", async () => {
    const { pool, transporter, logger } = createWorkerMocks();

    const exitCode = await runNotificationWorker({
      pool,
      transporter,
      mode: "delivery",
      environment: {
        NODE_ENV: "test",
        DATABASE_WORKER_URL: stagingWorkerUrl(),
        NOTIFICATION_WORKER_STAGE: "staging",
        NOTIFICATION_WORKER_NON_DELIVERY: "false",
        NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "stage-db.example.test",
        NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF: "stagingref",
      },
      logger,
    });

    expect(exitCode).toBe(2);
    expect(pool.query).not.toHaveBeenCalled();
    expect(transporter.sendMail).not.toHaveBeenCalled();
    expect(transporter.close).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it("closes resources when worker permission checks fail", async () => {
    const { pool, transporter, logger } = createWorkerMocks([
      { rows: [{ ...privileges, can_claim: false }] },
    ]);

    const exitCode = await runNotificationWorker({
      pool,
      transporter,
      mode: "delivery",
      environment: productionWorkerEnvironment(),
      logger,
    });

    expect(exitCode).toBe(2);
    expect(pool.query).toHaveBeenCalledOnce();
    expect(transporter.close).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it("handles shutdown requests once and removes process listeners after a run", () => {
    const logger = { ...console, info: vi.fn() };
    const handleShutdown = createWorkerShutdownHandler(logger);
    handleShutdown();
    handleShutdown();
    expect(logger.info).toHaveBeenCalledWith(
      "Worker shutdown requested; finishing the bounded run.",
    );
    expect(logger.info).toHaveBeenCalledOnce();

    const termListenersBefore = process.listenerCount("SIGTERM");
    const interruptListenersBefore = process.listenerCount("SIGINT");
    const removeHandlers = installWorkerShutdownHandlers();
    expect(process.listenerCount("SIGTERM")).toBe(termListenersBefore + 1);
    expect(process.listenerCount("SIGINT")).toBe(interruptListenersBefore + 1);
    removeHandlers();
    expect(process.listenerCount("SIGTERM")).toBe(termListenersBefore);
    expect(process.listenerCount("SIGINT")).toBe(interruptListenersBefore);
  });
});
