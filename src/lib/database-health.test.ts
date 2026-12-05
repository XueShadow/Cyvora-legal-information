import { X509Certificate } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rootCertificates } from "node:tls";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn());
const PoolMock = vi.hoisted(() => vi.fn());
const databaseUrl = (user: string, password: string) =>
  ["postgres", "ql://", user, ":", password, "@db.example.test:5432/cyvora"].join("");

vi.mock("pg", () => ({ Pool: PoolMock }));

async function loadDatabase() {
  vi.resetModules();
  return import("@/lib/database");
}

const schemaRows = {
  feedback_table: "website_feedback_submissions",
  security_table: "website_security_reports",
  notification_table: "website_submission_notifications",
  persist_feedback: "cyvora_persist_feedback",
  persist_security: "cyvora_persist_security_report",
  update_notification: "cyvora_update_notification",
  claim_notifications: "cyvora_claim_notifications",
  heartbeat_table: "website_worker_heartbeat",
  record_heartbeat: "cyvora_record_worker_heartbeat",
  worker_health: "cyvora_get_worker_health",
};

const appPermissionRow = {
  can_persist_feedback: true,
  can_persist_security: true,
  can_update: true,
  can_claim: false,
  can_heartbeat: false,
  can_worker_health: false,
  has_direct_private_table_access: false,
};

const workerPermissionRow = {
  can_claim: true,
  can_update: true,
  can_heartbeat: true,
  can_worker_health: true,
  can_persist_feedback: false,
  can_persist_security: false,
  has_direct_private_table_access: false,
};

const workerIdentityRow = {
  login_name: "cyvora_worker_login",
  database_name: "cyvora",
  ssl: true,
  version: "TLSv1.3",
  cipher: "TLS_AES_256_GCM_SHA384",
};

beforeEach(() => {
  vi.resetModules();
  query.mockReset();
  PoolMock.mockReset();
  PoolMock.mockImplementation(function MockPool() {
    return { query };
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("database health checks", () => {
  it("reports missing worker credentials and disabled TLS separately", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", "");
    vi.stubEnv("DATABASE_WORKER_SSL", "false");
    const database = await loadDatabase();
    expect(await database.checkNotificationWorkerHealth()).toEqual({
      credentials: "missing",
      identity: "not_checked",
      tls: "disabled",
      connection: "not_checked",
      permissions: "not_checked",
    });

    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker", "fixture"));
    expect(await database.checkNotificationWorkerHealth()).toEqual({
      credentials: "invalid",
      identity: "not_checked",
      tls: "disabled",
      connection: "not_checked",
      permissions: "not_checked",
    });
  });

  it("rejects using the application identity for the worker connection", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login.projectref", "app-fixture"));
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_app_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    const database = await loadDatabase();
    expect(await database.checkNotificationWorkerHealth()).toMatchObject({
      credentials: "invalid",
      identity: "not_checked",
      connection: "not_checked",
    });
  });

  it("rejects worker URLs that disable certificate verification", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login", "app-fixture"));
    vi.stubEnv(
      "DATABASE_WORKER_URL",
      `${databaseUrl("cyvora_worker_login", "worker-fixture")}?sslmode=no-verify`,
    );
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    const database = await loadDatabase();

    expect(await database.checkNotificationWorkerHealth()).toMatchObject({
      credentials: "invalid",
      identity: "not_checked",
      tls: "not_checked",
      connection: "not_checked",
    });
  });

  it("checks application connectivity, schema, and function permissions", async () => {
    const appUrl = databaseUrl("cyvora_app_login", "app-fixture");
    vi.stubEnv("DATABASE_URL", `${appUrl}?sslmode=require`);
    vi.stubEnv("DATABASE_SSL", "true");
    query
      .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] })
      .mockResolvedValueOnce({ rows: [schemaRows] })
      .mockResolvedValueOnce({ rows: [appPermissionRow] });
    const database = await loadDatabase();

    expect(await database.checkDatabaseHealth()).toEqual({
      connection: "ready",
      tls: "enabled",
      schema: "ready",
      permissions: "ready",
    });
    expect(PoolMock).toHaveBeenCalledWith(expect.objectContaining({
      connectionString: appUrl,
      ssl: expect.objectContaining({
        rejectUnauthorized: true,
        servername: "db.example.test",
      }),
    }));
  });

  it("marks app permissions failed when it can claim worker jobs", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login", "app-fixture"));
    vi.stubEnv("DATABASE_SSL", "true");
    query
      .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] })
      .mockResolvedValueOnce({ rows: [schemaRows] })
      .mockResolvedValueOnce({ rows: [{ ...appPermissionRow, can_claim: true }] });
    const database = await loadDatabase();

    expect(await database.checkDatabaseHealth()).toMatchObject({
      connection: "ready",
      schema: "ready",
      permissions: "failed",
    });
  });

  it("marks app permissions failed when it can use worker-only functions", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login", "app-fixture"));
    vi.stubEnv("DATABASE_SSL", "true");
    query
      .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] })
      .mockResolvedValueOnce({ rows: [schemaRows] })
      .mockResolvedValueOnce({
        rows: [{ ...appPermissionRow, can_worker_health: true }],
      });
    const database = await loadDatabase();

    expect(await database.checkDatabaseHealth()).toMatchObject({
      permissions: "failed",
    });
  });

  it("verifies worker claims, updates, heartbeat, and submission restrictions", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login", "app-fixture"));
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query
      .mockResolvedValueOnce({ rows: [workerIdentityRow] })
      .mockResolvedValueOnce({ rows: [workerPermissionRow] });
    const database = await loadDatabase();

    expect(await database.checkNotificationWorkerHealth()).toEqual({
      credentials: "configured",
      identity: "verified",
      tls: "enabled",
      connection: "ready",
      permissions: "ready",
    });
  });

  it("marks worker permissions failed when it can persist security reports", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login", "app-fixture"));
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query
      .mockResolvedValueOnce({ rows: [workerIdentityRow] })
      .mockResolvedValueOnce({
        rows: [{ ...workerPermissionRow, can_persist_security: true }],
      });
    const database = await loadDatabase();

    expect(await database.checkNotificationWorkerHealth()).toMatchObject({
      connection: "ready",
      permissions: "failed",
    });
  });

  it("rejects worker connections authenticated as an unexpected database identity", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query.mockResolvedValueOnce({
      rows: [{ ...workerIdentityRow, login_name: "cyvora_app_login" }],
    });
    const database = await loadDatabase();

    expect(await database.checkNotificationWorkerHealth()).toEqual({
      credentials: "configured",
      identity: "failed",
      tls: "not_checked",
      connection: "ready",
      permissions: "not_checked",
    });
  });

  it("does not report worker database readiness when the connection query fails", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query.mockRejectedValueOnce(new Error("private connection failure"));
    const database = await loadDatabase();

    expect(await database.checkNotificationWorkerHealth()).toEqual({
      credentials: "configured",
      identity: "not_checked",
      tls: "not_checked",
      connection: "unavailable",
      permissions: "not_checked",
    });
  });

  it("does not report worker TLS verified without pg_stat_ssl evidence", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query.mockResolvedValueOnce({
      rows: [{ ...workerIdentityRow, ssl: false }],
    });
    const database = await loadDatabase();

    expect(await database.checkNotificationWorkerHealth()).toMatchObject({
      identity: "verified",
      tls: "disabled",
      permissions: "not_checked",
    });
  });

  it("uses the certificate-verifying worker pool for observability", async () => {
    const workerUrl = databaseUrl("cyvora_worker_login.projectref", "worker-fixture");
    vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login.projectref", "app-fixture"));
    vi.stubEnv("DATABASE_WORKER_URL", `${workerUrl}?sslmode=require`);
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query.mockResolvedValueOnce({
      rows: [{
        last_completed_at: "2026-12-04T10:00:00.000Z",
        last_error_code: null,
        terminal_failures: "0",
      }],
    });
    const database = await loadDatabase();

    expect(await database.checkWorkerObservability()).toEqual({
      state: "ready",
      lastExecution: "succeeded",
      lastCompletedAt: "2026-12-04T10:00:00.000Z",
      terminalFailures: 0,
    });
    expect(PoolMock).toHaveBeenCalledWith(expect.objectContaining({
      connectionString: workerUrl,
      ssl: expect.objectContaining({
        rejectUnauthorized: true,
        servername: "db.example.test",
      }),
    }));
  });

  it("reports stale observability when no recent worker completion is returned", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query.mockResolvedValueOnce({ rows: [] });
    const database = await loadDatabase();

    expect(await database.checkWorkerObservability()).toEqual({
      state: "stale",
      lastExecution: "unknown",
      lastCompletedAt: null,
      terminalFailures: null,
    });
  });

  it("reports non-delivery heartbeat runs without treating them as successful delivery", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query.mockResolvedValueOnce({
      rows: [{
        last_completed_at: "2026-12-06T00:01:00.000Z",
        last_error_code: "NON_DELIVERY",
        terminal_failures: "0",
      }],
    });
    const database = await loadDatabase();

    expect(await database.checkWorkerObservability()).toEqual({
      state: "ready",
      lastExecution: "non_delivery",
      lastCompletedAt: "2026-12-06T00:01:00.000Z",
      terminalFailures: 0,
    });
  });

  it("loads the configured CA for both application and worker pools", async () => {
    const ca = rootCertificates.find((pem) => {
      const certificate = new X509Certificate(pem);
      const now = Date.now();
      return certificate.ca &&
        Date.parse(certificate.validFrom) <= now &&
        Date.parse(certificate.validTo) >= now;
    });
    if (!ca) throw new Error("No valid system CA certificate is available for this test.");
    const directory = mkdtempSync(join(tmpdir(), "cyvora-database-tls-"));
    const caPath = join(directory, "supabase-root.crt");
    writeFileSync(caPath, ca);
    try {
      vi.stubEnv("DATABASE_URL", databaseUrl("cyvora_app_login", "app-fixture"));
      vi.stubEnv("DATABASE_SSL", "true");
      vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
      vi.stubEnv("DATABASE_WORKER_SSL", "true");
      vi.stubEnv("DATABASE_SSL_CA_CERT_PATH", caPath);
      query
        .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] })
        .mockResolvedValueOnce({ rows: [schemaRows] })
        .mockResolvedValueOnce({ rows: [appPermissionRow] })
        .mockResolvedValueOnce({ rows: [workerIdentityRow] })
        .mockResolvedValueOnce({ rows: [workerPermissionRow] });
      const database = await loadDatabase();

      expect((await database.checkDatabaseHealth()).connection).toBe("ready");
      expect((await database.checkNotificationWorkerHealth()).connection).toBe("ready");
      expect(PoolMock).toHaveBeenNthCalledWith(1, expect.objectContaining({
        ssl: expect.objectContaining({
          ca,
          rejectUnauthorized: true,
          servername: "db.example.test",
        }),
      }));
      expect(PoolMock).toHaveBeenNthCalledWith(2, expect.objectContaining({
        ssl: expect.objectContaining({
          ca,
          rejectUnauthorized: true,
          servername: "db.example.test",
        }),
      }));
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("checks worker health using only read-only queries", async () => {
    vi.stubEnv("DATABASE_WORKER_URL", databaseUrl("cyvora_worker_login", "worker-fixture"));
    vi.stubEnv("DATABASE_WORKER_SSL", "true");
    query
      .mockResolvedValueOnce({ rows: [workerIdentityRow] })
      .mockResolvedValueOnce({ rows: [workerPermissionRow] })
      .mockResolvedValueOnce({ rows: [] });
    const database = await loadDatabase();

    await database.checkNotificationWorkerHealth();
    expect(await database.checkWorkerObservability()).toMatchObject({
      state: "stale",
    });

    const statements = query.mock.calls.map(([statement]) => String(statement));
    expect(statements).toHaveLength(3);
    expect(statements.every((statement) => /^\s*SELECT\b/i.test(statement))).toBe(true);
    expect(statements[0]).toContain("pg_stat_ssl");
    expect(statements[2]).toContain("public.cyvora_get_worker_health");
    expect(statements.some((statement) =>
      /SELECT\s+public\.cyvora_(?:claim_notifications|record_worker_heartbeat|update_notification)\s*\(/i
        .test(statement),
    )).toBe(false);
  });
});
