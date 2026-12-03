import { NextResponse } from "next/server";
import {
  checkDatabaseHealth,
  checkNotificationWorkerHealth,
  getDatabaseConfig,
} from "@/lib/database";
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
  const worker = await checkNotificationWorkerHealth()
    ? "ready"
    : "unconfigured";
  const requiredReady =
    database === "ready" &&
    redis &&
    feedbackMail === "configured" &&
    securityMail === "configured" &&
    worker === "ready";
  const status = requiredReady
    ? "ready"
    : (database === "missing" || database === "unavailable" || !redis)
      ? "unavailable"
      : "degraded";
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
        notificationWorker: worker,
      },
    },
    {
      status: status === "ready" ? 200 : status === "degraded" ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
