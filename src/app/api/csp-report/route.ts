import { NextResponse } from "next/server";
import { z } from "zod";
import { checkFeedbackRateLimit } from "@/lib/feedback/rate-limit";
import { getSiteOrigin } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reportSchema = z.object({
  "csp-report": z.object({
    "document-uri": z.string().max(2048).optional(),
    "blocked-uri": z.string().max(2048).optional(),
    "violated-directive": z.string().max(512).optional(),
    "effective-directive": z.string().max(512).optional(),
    "original-policy": z.string().max(4096).optional(),
  }).strict().optional(),
}).passthrough();

const MAX_REPORT_BYTES = 16_000;

export async function POST(request: Request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_REPORT_BYTES)) {
    return NextResponse.json({ error: "Report rejected." }, {
      status: 413,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!["application/csp-report", "application/reports+json", "application/json"].includes(contentType || "")) {
    return NextResponse.json({ error: "Report rejected." }, {
      status: 415,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const origin = request.headers.get("origin");
  const expectedOrigin = getSiteOrigin();
  if (origin) {
    try {
      if (!expectedOrigin || new URL(origin).origin !== expectedOrigin) {
        return NextResponse.json({ error: "Report rejected." }, {
          status: 403,
          headers: { "Cache-Control": "no-store" },
        });
      }
    } catch {
      return NextResponse.json({ error: "Report rejected." }, {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      });
    }
  }

  const rate = await checkFeedbackRateLimit(request, "csp");
  if (rate !== "allowed") {
    return NextResponse.json({ error: "Reporting temporarily unavailable." }, {
      status: rate === "limited" ? 429 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return NextResponse.json({ error: "Report rejected." }, {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_REPORT_BYTES) {
    return NextResponse.json({ error: "Report rejected." }, { status: 413 });
  }

  try {
    const parsed = reportSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return NextResponse.json({ error: "Report rejected." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Report rejected." }, { status: 400 });
  }

  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
