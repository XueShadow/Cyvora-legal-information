import { Pool, type PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import type { FeedbackSubmission } from "@/lib/feedback/schema";

export type DatabaseConfigResult =
  | { state: "configured"; url: string }
  | { state: "missing" | "invalid" };

let pool: Pool | null = null;
let workerPool: Pool | null = null;

export function getDatabaseConfig(): DatabaseConfigResult {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return { state: "missing" };
  try {
    const parsed = new URL(url);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
      return { state: "invalid" };
    }
    if (!parsed.hostname || !parsed.username || !parsed.password) {
      return { state: "invalid" };
    }
    if (["postgres", "supabase_admin", "service_role"].includes(parsed.username)) {
      return { state: "invalid" };
    }
  } catch {
    return { state: "invalid" };
  }
  return { state: "configured", url };
}

export function getDatabasePool(): Pool | null {
  const config = getDatabaseConfig();
  if (config.state !== "configured") return null;
  if (!pool) {
    pool = new Pool({
      connectionString: config.url,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 10,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
      statement_timeout: 5_000,
    });
  }
  return pool;
}

export async function checkNotificationWorkerHealth(): Promise<boolean> {
  const url = process.env.DATABASE_WORKER_URL?.trim();
  if (!url) return false;
  if (process.env.DATABASE_WORKER_SSL !== "true") return false;
  try {
    const parsed = new URL(url);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol)) return false;
    if (["postgres", "supabase_admin", "service_role"].includes(parsed.username)) return false;
  } catch {
    return false;
  }

  if (!workerPool) {
    workerPool = new Pool({
      connectionString: url,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 2,
      ssl: { rejectUnauthorized: true },
      statement_timeout: 5_000,
    });
  }

  try {
    const result = await workerPool.query(
      `SELECT has_function_privilege(
         current_user,
         'public.cyvora_claim_notifications(integer)',
         'EXECUTE'
       ) AS can_claim,
       has_function_privilege(
         current_user,
         'public.cyvora_update_notification(character varying,character varying,character varying)',
         'EXECUTE'
       ) AS can_update`
    );
    const row = result.rows[0];
    return Boolean(row?.can_claim && row?.can_update);
  } catch {
    return false;
  }
}

export async function checkDatabaseHealth(): Promise<boolean> {
  const database = getDatabasePool();
  if (!database) return false;
  try {
    const result = await database.query(
      `SELECT to_regclass('public.website_feedback_submissions') AS feedback_table,
              to_regclass('public.website_security_reports') AS security_table,
              to_regclass('public.website_submission_notifications') AS notification_table,
              to_regprocedure('public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)') AS persist_feedback,
              to_regprocedure('public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)') AS persist_security,
              to_regprocedure('public.cyvora_update_notification(character varying,character varying,character varying)') AS update_notification,
              to_regprocedure('public.cyvora_claim_notifications(integer)') AS claim_notifications`
    );
    const row = result.rows[0];
    if (!row || Object.values(row).some((value) => value === null)) return false;
    const privileges = await database.query(
      `SELECT
         has_function_privilege(current_user, 'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)', 'EXECUTE') AS can_persist_feedback,
         has_function_privilege(current_user, 'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)', 'EXECUTE') AS can_persist_security,
         has_function_privilege(current_user, 'public.cyvora_claim_notifications(integer)', 'EXECUTE') AS can_claim`
    );
    const appPrivileges = privileges.rows[0];
    if (!appPrivileges?.can_persist_feedback ||
        !appPrivileges?.can_persist_security ||
        appPrivileges?.can_claim) return false;
    return true;
  } catch {
    return false;
  }
}

export type WorkerObservability =
  | { state: "ready"; terminalFailures: number }
  | { state: "stale" | "unavailable"; terminalFailures: number };

export async function checkWorkerObservability(): Promise<WorkerObservability> {
  const database = getDatabasePool();
  if (!database) return { state: "unavailable", terminalFailures: 0 };
  const maxAge = Number(process.env.NOTIFICATION_WORKER_HEARTBEAT_MAX_AGE_MINUTES || "30");
  if (!Number.isInteger(maxAge) || maxAge < 1 || maxAge > 1440) {
    return { state: "unavailable", terminalFailures: 0 };
  }
  try {
    const result = await database.query(
      `SELECT last_completed_at,last_error_code,terminal_failures
       FROM public.cyvora_get_worker_health($1)`,
      [maxAge],
    );
    if (result.rows.length === 0) {
      return { state: "stale", terminalFailures: 0 };
    }
    const row = result.rows[0];
    return {
      state: "ready",
      terminalFailures: Number(row.terminal_failures || 0),
    };
  } catch {
    return { state: "unavailable", terminalFailures: 0 };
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
  if (!database) return;
  await database.query(
    `SELECT public.cyvora_update_notification($1,$2,$3)`,
    [reference, status, errorCode || null],
  );
}
