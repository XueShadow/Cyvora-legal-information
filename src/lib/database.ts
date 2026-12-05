import { Pool, type PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import type { ConnectionOptions } from "node:tls";
import type { FeedbackSubmission } from "@/lib/feedback/schema";
import {
  APP_DATABASE_LOGIN_ROLE,
  WORKER_DATABASE_LOGIN_ROLE,
  isExpectedDatabaseLoginRole,
  isPrivilegedDatabaseIdentity,
  normalizePostgresUrlForVerifiedTls,
  sameDatabaseLoginIdentity,
  matchesDatabaseEndpoint,
} from "@/lib/database-identity.mjs";
import { loadDatabaseTlsOptions } from "@/lib/database-tls.mjs";
import {
  APPROVED_DATABASE_NAME,
  APPROVED_DATABASE_PORT,
  PRODUCTION_DATABASE_HOST,
  PRODUCTION_DATABASE_PROJECT_REF,
  resolveDeploymentEnvironment,
} from "@/lib/deployment-policy.mjs";

export type DatabaseConfigResult =
  | { state: "configured"; url: string }
  | { state: "missing" | "invalid" };

type DatabaseConnectionConfig =
  | { state: "configured"; url: string; sslOptions: ConnectionOptions }
  | { state: "missing" | "invalid" };

export type ApplicationDatabaseHealth = {
  connection: "ready" | "missing" | "invalid" | "unavailable" | "not_checked";
  tls: "enabled" | "disabled" | "not_checked";
  schema: "ready" | "unavailable" | "not_checked";
  permissions: "ready" | "failed" | "unavailable" | "not_checked";
};

export type WorkerDatabaseHealth = {
  credentials: "configured" | "missing" | "invalid";
  identity: "verified" | "failed" | "not_checked";
  tls: "enabled" | "disabled" | "not_checked";
  connection: "ready" | "unavailable" | "not_checked";
  permissions: "ready" | "failed" | "unavailable" | "not_checked";
};

let pool: Pool | null = null;
let workerPool: Pool | null = null;

function getExpectedDatabaseEndpoint() {
  const deployment = resolveDeploymentEnvironment(process.env);
  if (deployment.state === "local") return null;
  if (deployment.state === "invalid") return { invalid: true };
  if (deployment.state === "staging") {
    const host = process.env.DATABASE_EXPECTED_HOST?.trim();
    const projectRef = process.env.DATABASE_EXPECTED_PROJECT_REF?.trim();
    const database = process.env.DATABASE_EXPECTED_DATABASE?.trim();
    const port = Number(process.env.DATABASE_EXPECTED_PORT?.trim());
    if (!host || !projectRef ||
        port !== APPROVED_DATABASE_PORT ||
        database !== APPROVED_DATABASE_NAME ||
        host.toLowerCase() === PRODUCTION_DATABASE_HOST ||
        projectRef.toLowerCase() === PRODUCTION_DATABASE_PROJECT_REF) {
      return { invalid: true };
    }
    return { invalid: false, expected: { host, projectRef, port, database } };
  }
  return {
    invalid: false,
    expected: {
      host: PRODUCTION_DATABASE_HOST,
      projectRef: PRODUCTION_DATABASE_PROJECT_REF,
      port: 5432,
      database: "postgres",
    },
  };
}

function resolveDatabaseConfig(): DatabaseConnectionConfig {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return { state: "missing" };
  if (process.env.DATABASE_SSL !== "true") return { state: "invalid" };
  try {
    const parsed = new URL(url);
    const certificateVerifiedUrl = normalizePostgresUrlForVerifiedTls(url);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
      return { state: "invalid" };
    }
    if (!parsed.hostname || !parsed.username || !parsed.password || !parsed.pathname.slice(1)) {
      return { state: "invalid" };
    }
    if (isPrivilegedDatabaseIdentity(parsed.username) ||
        !isExpectedDatabaseLoginRole(parsed.username, APP_DATABASE_LOGIN_ROLE) ||
        certificateVerifiedUrl === null) {
      return { state: "invalid" };
    }
    const endpoint = getExpectedDatabaseEndpoint();
    if (endpoint?.invalid ||
        (endpoint?.expected && !matchesDatabaseEndpoint(parsed, endpoint.expected))) {
      return { state: "invalid" };
    }
    const tls = loadDatabaseTlsOptions(
      process.env.DATABASE_SSL_CA_CERT_PATH,
      parsed.hostname,
      process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test",
    );
    if (tls.state !== "configured") return { state: "invalid" };
    return {
      state: "configured",
      url: certificateVerifiedUrl,
      sslOptions: tls.options,
    };
  } catch {
    return { state: "invalid" };
  }
}

export function getDatabaseConfig(): DatabaseConfigResult {
  const config = resolveDatabaseConfig();
  return config.state === "configured"
    ? { state: "configured", url: config.url }
    : config;
}

export function getDatabasePool(): Pool | null {
  const config = resolveDatabaseConfig();
  if (config.state !== "configured") return null;
  if (!pool) {
    pool = new Pool({
      connectionString: config.url,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 10,
      ssl: config.sslOptions,
      statement_timeout: 5_000,
    });
  }
  return pool;
}

function getWorkerDatabaseConfig(): DatabaseConnectionConfig {
  const url = process.env.DATABASE_WORKER_URL?.trim();
  if (!url) return { state: "missing" };
  if (process.env.DATABASE_WORKER_SSL !== "true") return { state: "invalid" };
  try {
    const parsed = new URL(url);
    const certificateVerifiedUrl = normalizePostgresUrlForVerifiedTls(url);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol) ||
        !parsed.hostname || !parsed.username || !parsed.password || !parsed.pathname.slice(1) ||
        isPrivilegedDatabaseIdentity(parsed.username) ||
        !isExpectedDatabaseLoginRole(parsed.username, WORKER_DATABASE_LOGIN_ROLE) ||
        certificateVerifiedUrl === null) {
      return { state: "invalid" };
    }
    const endpoint = getExpectedDatabaseEndpoint();
    if (endpoint?.invalid ||
        (endpoint?.expected && !matchesDatabaseEndpoint(parsed, endpoint.expected))) {
      return { state: "invalid" };
    }
    const tls = loadDatabaseTlsOptions(
      process.env.DATABASE_SSL_CA_CERT_PATH,
      parsed.hostname,
      process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test",
    );
    if (tls.state !== "configured") return { state: "invalid" };
    const appConfig = resolveDatabaseConfig();
    if (
      appConfig.state === "configured" &&
      sameDatabaseLoginIdentity(new URL(appConfig.url).username, parsed.username)
    ) {
      return { state: "invalid" };
    }
    return {
      state: "configured",
      url: certificateVerifiedUrl,
      sslOptions: tls.options,
    };
  } catch {
    return { state: "invalid" };
  }
}

function getWorkerDatabasePool(
  config: DatabaseConnectionConfig = getWorkerDatabaseConfig(),
): Pool | null {
  if (config.state !== "configured") return null;
  if (!workerPool) {
    workerPool = new Pool({
      connectionString: config.url,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 2,
      ssl: config.sslOptions,
      statement_timeout: 5_000,
    });
  }
  return workerPool;
}

export async function checkNotificationWorkerHealth(): Promise<WorkerDatabaseHealth> {
  const config = getWorkerDatabaseConfig();
  const tls = process.env.DATABASE_WORKER_SSL === "true" ? "not_checked" : "disabled";
  if (config.state !== "configured") {
    return {
      credentials: config.state,
      identity: "not_checked",
      tls,
      connection: "not_checked",
      permissions: "not_checked",
    };
  }

  const database = getWorkerDatabasePool(config);
  if (!database) {
    return {
      credentials: "configured",
      identity: "not_checked",
      tls,
      connection: "unavailable",
      permissions: "not_checked",
    };
  }

  let connectionIdentity: WorkerDatabaseHealth["identity"] = "not_checked";
  try {
    const parsedUrl = new URL(config.url);
    const expectedDatabase = decodeURIComponent(parsedUrl.pathname.slice(1));
    const result = await database.query(
      `SELECT current_user AS login_name,
              current_database() AS database_name,
              ssl, version, cipher
       FROM pg_stat_ssl
       WHERE pid = pg_backend_pid()`
    );
    const row = result.rows[0];
    if (!row) {
      return {
        credentials: "configured",
        identity: "failed",
        tls: "not_checked",
        connection: "unavailable",
        permissions: "not_checked",
      };
    }
    connectionIdentity = row.login_name === WORKER_DATABASE_LOGIN_ROLE &&
      row.database_name === expectedDatabase
      ? "verified"
      : "failed";
    const tlsVerified = row.ssl === true &&
      typeof row.version === "string" &&
      typeof row.cipher === "string";
    if (connectionIdentity !== "verified" || !tlsVerified) {
      return {
        credentials: "configured",
        identity: connectionIdentity,
        tls: row.ssl === false ? "disabled" : "not_checked",
        connection: "ready",
        permissions: "not_checked",
      };
    }
  } catch {
    return {
      credentials: "configured",
      identity: "not_checked",
      tls: "not_checked",
      connection: "unavailable",
      permissions: "not_checked",
    };
  }

  try {
    const result = await database.query(
      `SELECT has_function_privilege(
         current_user,
         'public.cyvora_claim_notifications(integer)',
         'EXECUTE'
       ) AS can_claim,
       has_function_privilege(
         current_user,
         'public.cyvora_update_notification(character varying,character varying,character varying)',
         'EXECUTE'
       ) AS can_update,
       has_function_privilege(
         current_user,
         'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)',
         'EXECUTE'
       ) AS can_heartbeat,
       has_function_privilege(
         current_user,
         'public.cyvora_get_worker_health(integer)',
         'EXECUTE'
       ) AS can_worker_health,
       has_function_privilege(
         current_user,
         'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)',
         'EXECUTE'
       ) AS can_persist_feedback,
       has_function_privilege(
         current_user,
         'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)',
         'EXECUTE'
       ) AS can_persist_security,
       EXISTS (
         SELECT 1
         FROM (VALUES
           ('public.website_feedback_submissions'),
           ('public.website_security_reports'),
           ('public.website_submission_notifications'),
           ('public.website_worker_heartbeat')
         ) AS private_tables(table_name)
         WHERE has_any_column_privilege(current_user, table_name, 'SELECT')
            OR has_any_column_privilege(current_user, table_name, 'INSERT')
            OR has_any_column_privilege(current_user, table_name, 'UPDATE')
            OR has_any_column_privilege(current_user, table_name, 'REFERENCES')
            OR has_table_privilege(current_user, table_name, 'DELETE')
            OR has_table_privilege(current_user, table_name, 'TRUNCATE')
            OR has_table_privilege(current_user, table_name, 'TRIGGER')
       ) AS has_direct_private_table_access`
    );
    const row = result.rows[0];
    if (!row) {
      return {
        credentials: "configured",
        identity: connectionIdentity,
        tls: "enabled",
        connection: "ready",
        permissions: "unavailable",
      };
    }
    return {
      credentials: "configured",
      identity: connectionIdentity,
      tls: "enabled",
      connection: "ready",
      permissions: row.can_claim && row.can_update && row.can_heartbeat &&
          row.can_worker_health &&
          !row.can_persist_feedback && !row.can_persist_security &&
          !row.has_direct_private_table_access
        ? "ready"
        : "failed",
    };
  } catch {
    return {
      credentials: "configured",
      identity: connectionIdentity,
      tls: "enabled",
      connection: "ready",
      permissions: "unavailable",
    };
  }
}

export async function checkDatabaseHealth(): Promise<ApplicationDatabaseHealth> {
  const config = getDatabaseConfig();
  if (config.state !== "configured") {
    return {
      connection: config.state,
      tls: process.env.DATABASE_SSL === "true" ? "enabled" : "disabled",
      schema: "not_checked",
      permissions: "not_checked",
    };
  }
  if (process.env.DATABASE_SSL !== "true") {
    return {
      connection: "not_checked",
      tls: "disabled",
      schema: "not_checked",
      permissions: "not_checked",
    };
  }

  const database = getDatabasePool();
  if (!database) {
    return {
      connection: "unavailable",
      tls: "enabled",
      schema: "not_checked",
      permissions: "not_checked",
    };
  }
  try {
    await database.query("SELECT 1");
  } catch {
    return {
      connection: "unavailable",
      tls: "enabled",
      schema: "not_checked",
      permissions: "not_checked",
    };
  }

  let schemaReady = false;
  try {
    const result = await database.query(
      `SELECT to_regclass('public.website_feedback_submissions') AS feedback_table,
              to_regclass('public.website_security_reports') AS security_table,
              to_regclass('public.website_submission_notifications') AS notification_table,
              to_regclass('public.website_worker_heartbeat') AS heartbeat_table,
              to_regprocedure('public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)') AS persist_feedback,
              to_regprocedure('public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)') AS persist_security,
              to_regprocedure('public.cyvora_update_notification(character varying,character varying,character varying)') AS update_notification,
              to_regprocedure('public.cyvora_claim_notifications(integer)') AS claim_notifications,
              to_regprocedure('public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)') AS record_heartbeat,
              to_regprocedure('public.cyvora_get_worker_health(integer)') AS worker_health`
    );
    const row = result.rows[0];
    schemaReady = Boolean(row && Object.values(row).every((value) => value !== null));
  } catch {
    return {
      connection: "ready",
      tls: "enabled",
      schema: "unavailable",
      permissions: "not_checked",
    };
  }
  if (!schemaReady) {
    return {
      connection: "ready",
      tls: "enabled",
      schema: "unavailable",
      permissions: "not_checked",
    };
  }

  try {
    const privileges = await database.query(
      `SELECT
         has_function_privilege(current_user, 'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)', 'EXECUTE') AS can_persist_feedback,
         has_function_privilege(current_user, 'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)', 'EXECUTE') AS can_persist_security,
         has_function_privilege(current_user, 'public.cyvora_update_notification(character varying,character varying,character varying)', 'EXECUTE') AS can_update,
         has_function_privilege(current_user, 'public.cyvora_claim_notifications(integer)', 'EXECUTE') AS can_claim,
         has_function_privilege(current_user, 'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)', 'EXECUTE') AS can_heartbeat,
         has_function_privilege(current_user, 'public.cyvora_get_worker_health(integer)', 'EXECUTE') AS can_worker_health,
         EXISTS (
           SELECT 1
           FROM (VALUES
             ('public.website_feedback_submissions'),
             ('public.website_security_reports'),
             ('public.website_submission_notifications'),
             ('public.website_worker_heartbeat')
           ) AS private_tables(table_name)
           WHERE has_any_column_privilege(current_user, table_name, 'SELECT')
              OR has_any_column_privilege(current_user, table_name, 'INSERT')
              OR has_any_column_privilege(current_user, table_name, 'UPDATE')
              OR has_any_column_privilege(current_user, table_name, 'REFERENCES')
              OR has_table_privilege(current_user, table_name, 'DELETE')
              OR has_table_privilege(current_user, table_name, 'TRUNCATE')
              OR has_table_privilege(current_user, table_name, 'TRIGGER')
         ) AS has_direct_private_table_access`
    );
    const appPrivileges = privileges.rows[0];
    return {
      connection: "ready",
      tls: "enabled",
      schema: "ready",
      permissions: appPrivileges?.can_persist_feedback &&
          appPrivileges?.can_persist_security &&
          appPrivileges?.can_update &&
          !appPrivileges?.can_claim &&
          !appPrivileges?.can_heartbeat &&
          !appPrivileges?.can_worker_health &&
          !appPrivileges?.has_direct_private_table_access
        ? "ready"
        : "failed",
    };
  } catch {
    return {
      connection: "ready",
      tls: "enabled",
      schema: "ready",
      permissions: "unavailable",
    };
  }
}

export type WorkerObservability =
  | {
      state: "ready";
      lastExecution: "succeeded" | "failed" | "non_delivery";
      lastCompletedAt: string;
      terminalFailures: number;
    }
  | {
      state: "stale" | "unavailable";
      lastExecution: "unknown";
      lastCompletedAt: null;
      terminalFailures: null;
    };

export async function checkWorkerObservability(): Promise<WorkerObservability> {
  const database = getWorkerDatabasePool();
  const unavailable = {
    state: "unavailable" as const,
    lastExecution: "unknown" as const,
    lastCompletedAt: null,
    terminalFailures: null,
  };
  if (!database) return unavailable;
  const maxAge = Number(process.env.NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES || "30");
  if (!Number.isInteger(maxAge) || maxAge < 1 || maxAge > 1440) {
    return unavailable;
  }
  try {
    const result = await database.query(
      `SELECT last_completed_at,last_error_code,terminal_failures
       FROM public.cyvora_get_worker_health($1)`,
      [maxAge],
    );
    if (result.rows.length === 0) {
      return {
        state: "stale",
        lastExecution: "unknown",
        lastCompletedAt: null,
        terminalFailures: null,
      };
    }
    const row = result.rows[0];
    if (!row.last_completed_at) {
      return {
        state: "stale",
        lastExecution: "unknown",
        lastCompletedAt: null,
        terminalFailures: null,
      };
    }
    return {
      state: "ready",
      lastExecution: row.last_error_code === "NON_DELIVERY"
        ? "non_delivery"
        : row.last_error_code
          ? "failed"
          : "succeeded",
      lastCompletedAt: new Date(row.last_completed_at).toISOString(),
      terminalFailures: Number(row.terminal_failures || 0),
    };
  } catch {
    return unavailable;
  }
}

export type PersistedSubmission = {
  id: string;
  reference: string;
  created: boolean;
};

function normalizeIdempotencyKey(value: string | null): string {
  if (value) {
    const normalized = value.trim();
    if (/^[A-Za-z0-9_-]{16,64}$/.test(normalized)) return normalized;
  }
  return randomUUID();
}

async function insertSubmission(
  client: PoolClient,
  channel: "feedback" | "security",
  submission: FeedbackSubmission,
  reference: string,
  idempotencyKey: string,
): Promise<PersistedSubmission> {
  const id = randomUUID();
  const category = submission.category;
  const replyEmail = submission.replyEmail || null;
  const appVersion = submission.appVersion || null;
  const androidVersion = submission.androidVersion || null;
  const deviceModel = submission.deviceModel || null;
  const rating = "rating" in submission ? submission.rating ?? null : null;

  let result;
  if (channel === "security") {
    result = await client.query(
      `SELECT id, public_reference, created
       FROM public.cyvora_persist_security_report($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, reference, idempotencyKey, submission.subject, submission.description,
        replyEmail, appVersion, androidVersion, deviceModel],
    );
  } else {
    result = await client.query(
      `SELECT id, public_reference, created
       FROM public.cyvora_persist_feedback($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, reference, idempotencyKey, category, submission.subject, submission.description,
        replyEmail, appVersion, androidVersion, deviceModel, rating],
    );
  }
  if (!result.rows[0]) throw new Error("Idempotency lookup failed.");
  return {
    id: result.rows[0].id as string,
    reference: result.rows[0].public_reference as string,
    created: result.rows[0].created as boolean,
  };
}

export async function persistSubmission(
  channel: "feedback" | "security",
  submission: FeedbackSubmission,
  reference: string,
  idempotencyKeyHeader: string | null,
): Promise<PersistedSubmission> {
  const database = getDatabasePool();
  if (!database) throw new Error("Database configuration is unavailable.");
  const idempotencyKey = normalizeIdempotencyKey(idempotencyKeyHeader);
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const persisted = await insertSubmission(
      client,
      channel,
      submission,
      reference,
      idempotencyKey,
    );
    await client.query("COMMIT");
    return persisted;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateSubmissionNotification(
  reference: string,
  status: "accepted" | "failed" | "skipped",
  errorCode?: string,
): Promise<void> {
  const database = getDatabasePool();
  if (!database) throw new Error("Database configuration is unavailable.");
  await database.query(
    `SELECT public.cyvora_update_notification($1,$2,$3)`,
    [reference, status, errorCode || null],
  );
}
