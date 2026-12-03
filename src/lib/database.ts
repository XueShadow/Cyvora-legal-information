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
  const table = channel === "security"
    ? "website_security_reports"
    : "website_feedback_submissions";
  const category = submission.category;
  const replyEmail = submission.replyEmail || null;
  const appVersion = submission.appVersion || null;
  const androidVersion = submission.androidVersion || null;
  const deviceModel = submission.deviceModel || null;
  const rating = "rating" in submission ? submission.rating ?? null : null;

  const result = await client.query(
    `INSERT INTO ${table}
      (id, public_reference, idempotency_key, category, subject, description,
       reply_email, app_version, android_version, device_model, rating)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id, public_reference`,
    [id, reference, idempotencyKey, category, submission.subject,
      submission.description, replyEmail, appVersion, androidVersion, deviceModel, rating],
  );

  if (result.rowCount && result.rows[0]) {
    const inserted = result.rows[0] as { id: string; public_reference: string };
    await client.query(
      `INSERT INTO website_submission_notifications
        (id, channel, ${channel === "security" ? "security_report_id" : "feedback_submission_id"},
         public_reference, status, attempts)
       VALUES ($1,$2,$3,$4,'pending',0)`,
      [randomUUID(), channel, inserted.id, inserted.public_reference],
    );
    return { id: inserted.id, reference: inserted.public_reference, created: true };
  }

  const existing = await client.query(
    `SELECT id, public_reference FROM ${table} WHERE idempotency_key = $1 LIMIT 1`,
    [idempotencyKey],
  );
  if (!existing.rows[0]) throw new Error("Idempotency lookup failed.");
  return {
    id: existing.rows[0].id as string,
    reference: existing.rows[0].public_reference as string,
    created: false,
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
    `UPDATE website_submission_notifications
     SET status=$2, attempts=attempts+1,
         last_error_code=$3, updated_at=NOW()
     WHERE public_reference=$1`,
    [reference, status, errorCode || null],
  );
}
