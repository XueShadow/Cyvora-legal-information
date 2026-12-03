import { NextResponse } from "next/server";
import { checkDatabaseHealth, getDatabaseConfig } from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = getDatabaseConfig();
  if (config.state !== "configured") {
    return NextResponse.json({ status: "unavailable", database: "missing" }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const healthy = await checkDatabaseHealth();
  return NextResponse.json(
    { status: healthy ? "ready" : "unavailable", database: healthy ? "connected" : "unavailable" },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
