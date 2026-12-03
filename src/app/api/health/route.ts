import { NextResponse } from "next/server";
import { checkDatabaseHealth, getDatabaseConfig } from "@/lib/database";
import { getFeedbackMailConfig } from "@/lib/feedback/mail";
import { checkRedisConnectivity } from "@/lib/feedback/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = getDatabaseConfig();
  const database = config.state === "configured"
    ? (await checkDatabaseHealth() ? "ready" : "unavailable")
    : "missing";
  const redis = await checkRedisConnectivity();
  const feedbackMail = getFeedbackMailConfig("feedback").state;
  const securityMail = getFeedbackMailConfig("security").state;
  const workerConfigured = process.env.NOTIFICATION_WORKER_READY === "true";
  const externalReady =
    database === "ready" &&
    redis &&
    feedbackMail === "configured" &&
    securityMail === "configured";
  const status = externalReady
    ? "ready"
    : database === "ready" || redis
      ? "degraded"
      : "unavailable";
  return NextResponse.json(
    {
      status,
      checks: {
        website: "ready",
        database,
        redis: redis ? "ready" : "unavailable",
        smtp: {
          feedback: feedbackMail,
          security: securityMail,
        },
        notificationWorker: workerConfigured ? "configured" : "unconfigured",
      },
    },
    {
      status: status === "ready" ? 200 : status === "degraded" ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
