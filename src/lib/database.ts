import { Pool, type PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import type { FeedbackSubmission } from "@/lib/feedback/schema";

export type DatabaseConfigResult =
  | { state: "configured"; url: string }
  | { state: "missing" | "invalid" };

let pool: Pool | null = null;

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

export async function checkDatabaseHealth(): Promise<boolean> {
  const database = getDatabasePool();
  if (!database) return false;
  try {
    await database.query("SELECT 1");
    return true;
  } catch {
    return false;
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
