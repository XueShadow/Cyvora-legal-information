import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getFeedbackMailConfig, sendFeedbackEmail } from "@/lib/feedback/mail";
import { checkFeedbackRateLimit, type FeedbackChannel } from "@/lib/feedback/rate-limit";
import type { FeedbackSubmission } from "@/lib/feedback/schema";
import { getSiteOrigin } from "@/lib/site-config";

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

async function readBoundedBody(request: Request): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch (error) {
          console.error(
            "Cyvora feedback request body cancellation failed.",
            error instanceof Error ? error.name : "UnknownError",
          );
        }
        throw new RangeError("Feedback request body exceeds the allowed size.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function processFeedbackSubmission(
  request: Request,
  channel: FeedbackChannel,
  schema: z.ZodType<FeedbackSubmission>,
): Promise<Response> {
  const mailConfig = getFeedbackMailConfig(channel);
  if (mailConfig.state !== "configured") {
    if (mailConfig.state === "invalid") {
      console.error(`Cyvora ${channel} email configuration is invalid.`);
    }
    return jsonResponse(
      { error: "This reporting channel is not configured yet. Please try again later." },
      503,
    );
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    if (!/^\d+$/.test(contentLength)) {
      return jsonResponse({ error: "The feedback request has an invalid size." }, 400);
    }
    if (Number(contentLength) > MAX_BODY_BYTES) {
      return jsonResponse({ error: "The feedback message is too large." }, 413);
    }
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

  const rateResult = await checkFeedbackRateLimit(request, channel);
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
    rawBody = await readBoundedBody(request);
  } catch (error) {
    if (error instanceof RangeError) {
      return jsonResponse({ error: "The feedback message is too large." }, 413);
    }
    console.error(
      `Cyvora ${channel} request body could not be read.`,
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ error: "The feedback request could not be read." }, 400);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Provide feedback in the expected format." }, 400);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "Check the required fields and try again." }, 400);
  }

  const reference = `CVR-${randomUUID().replaceAll("-", "").toUpperCase()}`;
  try {
    await sendFeedbackEmail(parsed.data, mailConfig.config, reference);
  } catch (error) {
    console.error(
      `Cyvora ${channel} email delivery failed.`,
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse(
      { error: "Delivery could not be confirmed. You can retry; the recipient may receive a duplicate if the mail server accepted the earlier attempt." },
      502,
    );
  }

  return jsonResponse({ status: "submitted", reference }, 200);
}
