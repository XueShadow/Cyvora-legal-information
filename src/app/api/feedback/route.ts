import { NextResponse } from "next/server";
import { checkFeedbackRateLimit } from "@/lib/feedback/rate-limit";
import { getFeedbackMailConfig, sendFeedbackEmail } from "@/lib/feedback/mail";
import { feedbackSchema } from "@/lib/feedback/schema";
import { getSiteOrigin } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_000;

function jsonResponse(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const mailConfig = getFeedbackMailConfig();
  if (mailConfig.state !== "configured") {
    if (mailConfig.state === "invalid") {
      console.error("Cyvora feedback email configuration is invalid.");
    }
    return jsonResponse(
      { error: "Feedback delivery is not configured yet. Please try again later." },
      503,
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: "The feedback message is too large." }, 413);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return jsonResponse({ error: "Send feedback as JSON." }, 415);
  }

  const expectedOrigin = getSiteOrigin();
  const requestOrigin = request.headers.get("origin");
  if (!expectedOrigin || !requestOrigin) {
    return jsonResponse({ error: "Feedback is unavailable without a verified website origin." }, 503);
  }
  try {
    if (new URL(requestOrigin).origin !== expectedOrigin) {
      return jsonResponse({ error: "This feedback request was not accepted." }, 403);
    }
  } catch {
    return jsonResponse({ error: "This feedback request was not accepted." }, 403);
  }

  const rateResult = await checkFeedbackRateLimit(request);
  if (rateResult === "limited") {
    return jsonResponse(
      { error: "Too many submissions. Please wait before trying again." },
      429,
    );
  }
  if (rateResult === "unavailable") {
    return jsonResponse(
      { error: "Feedback is temporarily unavailable. Please try again later." },
      503,
    );
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: "The feedback request could not be read." }, 400);
  }
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return jsonResponse({ error: "The feedback message is too large." }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Provide feedback in the expected format." }, 400);
  }

  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "Check the required fields and try again." }, 400);
  }

  try {
    await sendFeedbackEmail(parsed.data, mailConfig.config);
  } catch (error) {
    console.error("Cyvora feedback email delivery failed.", error instanceof Error ? error.name : "UnknownError");
    return jsonResponse({ error: "Feedback could not be delivered. Please try again later." }, 502);
  }

  return jsonResponse({ status: "submitted" }, 200);
}
