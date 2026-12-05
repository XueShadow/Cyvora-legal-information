import { NextResponse } from "next/server";
import {
  checkDatabaseHealth,
  checkNotificationWorkerHealth,
  checkWorkerObservability,
} from "@/lib/database";
import { getFeedbackMailConfig } from "@/lib/feedback/mail";
import {
  checkRedisConnectivity,
  isFeedbackRateLimitConfigured,
} from "@/lib/feedback/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [database, redisReady, workerDatabase, observability] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisConnectivity(),
    checkNotificationWorkerHealth(),
    checkWorkerObservability(),
  ]);
  const rateLimitConfigured = isFeedbackRateLimitConfigured();
  const feedbackMail = getFeedbackMailConfig("feedback").state;
  const securityMail = getFeedbackMailConfig("security").state;
  const scheduler = process.env.NOTIFICATION_WORKER_SCHEDULER === "true"
    ? "operator_configured"
    : "unconfigured";

  const applicationReady =
    database.connection === "ready" &&
    database.tls === "enabled" &&
    database.schema === "ready" &&
    database.permissions === "ready" &&
    redisReady &&
    rateLimitConfigured &&
    feedbackMail === "configured" &&
    securityMail === "configured";
  const workerReady =
    workerDatabase.credentials === "configured" &&
    workerDatabase.identity === "verified" &&
    workerDatabase.tls === "enabled" &&
    workerDatabase.connection === "ready" &&
    workerDatabase.permissions === "ready" &&
    scheduler === "operator_configured" &&
    observability.state === "ready" &&
    observability.lastExecution === "succeeded" &&
    observability.terminalFailures === 0;
  const ready = applicationReady && workerReady;
  const databaseUnavailable =
    database.connection === "missing" ||
    database.connection === "invalid" ||
    database.connection === "unavailable" ||
    database.connection === "not_checked";
  const feedbackInfrastructureUnavailable = !redisReady || !rateLimitConfigured;
  const status = ready
    ? "ready"
    : databaseUnavailable || feedbackInfrastructureUnavailable
      ? "unavailable"
      : "degraded";

  return NextResponse.json(
    {
      status,
      checks: {
        website: "alive",
        database: {
          connection: database.connection,
          tls: database.tls,
          schema: database.schema,
          applicationPermissions: database.permissions,
        },
        redis: redisReady ? "ready" : "unavailable",
        feedbackRateLimit: rateLimitConfigured ? "configured" : "unavailable",
        smtp: {
          feedback: feedbackMail,
          security: securityMail,
        },
        notificationWorker: {
          credentials: workerDatabase.credentials,
          identity: workerDatabase.identity,
          tls: workerDatabase.tls,
          databaseConnection: workerDatabase.connection,
          permissions: workerDatabase.permissions,
          scheduler,
          schedulerExecution: "not_independently_verified",
          heartbeat: observability.state,
          lastExecution: observability.lastExecution,
          lastCompletedAt: observability.lastCompletedAt,
          terminalFailures: observability.terminalFailures,
        },
      },
    },
    {
      status: ready ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
