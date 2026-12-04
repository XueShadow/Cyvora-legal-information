import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getFeedbackMailConfig, sendFeedbackEmail } from "@/lib/feedback/mail";
import { checkFeedbackRateLimit } from "@/lib/feedback/rate-limit";
import type { FeedbackSubmission } from "@/lib/feedback/schema";
import { isRequestOriginAllowed } from "@/lib/site-config";
import {
  getDatabaseConfig,
  persistSubmission,
  updateSubmissionNotification,
} from "@/lib/database";

const MAX_BODY_BYTES = 16_000;

function safeSmtpErrorCode(error: unknown): string {
  const allowedCodes = new Set([
    "EAUTH",
    "ECONNECTION",
    "ECONNECTIONRESET",
    "ECONNREFUSED",
    "EENVELOPE",
    "ESOCKET",
    "ETIMEDOUT",
  ]);
  const candidate = error && typeof error === "object" && "code" in error
    ? error.code
    : null;
  return typeof candidate === "string" && allowedCodes.has(candidate)
    ? candidate
    : "SMTP_ERROR";
}

function jsonResponse(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function updateNotificationStatus(
  channel: "feedback" | "security",
  reference: string,
  status: "accepted" | "failed",
  errorCode?: string,
): Promise<void> {
  try {
    await updateSubmissionNotification(reference, status, errorCode);
  } catch (error) {
    console.error(
      `Cyvora ${channel} notification status update failed.`,
      error instanceof Error ? error.name : "UnknownError",
    );
  }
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
  channel: "feedback" | "security",
  schema: z.ZodType<FeedbackSubmission>,
): Promise<Response> {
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

  const requestOrigin = request.headers.get("origin");
  if (!requestOrigin) {
    return jsonResponse({ error: "Feedback is unavailable without a verified website origin." }, 503);
  }
  if (!isRequestOriginAllowed(requestOrigin)) {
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

  const mailConfig = getFeedbackMailConfig(channel);
  if (mailConfig.state !== "configured") {
    if (mailConfig.state === "invalid") {
      console.error(`Cyvora ${channel} email configuration is invalid.`);
    }
    return jsonResponse(
      { error: "Email delivery is unavailable. No submission was stored; please try again later." },
      503,
    );
  }

  const databaseConfig = getDatabaseConfig();
  if (databaseConfig.state !== "configured") {
    if (databaseConfig.state === "invalid") {
      console.error(`Cyvora ${channel} database configuration is invalid.`);
    }
    return jsonResponse(
      { error: "Submission storage is temporarily unavailable. Please try again later." },
      503,
    );
  }

  const fallbackReference = `CVR-${randomUUID().replaceAll("-", "").toUpperCase()}`;
  let persisted;
  try {
    persisted = await persistSubmission(
      channel,
      parsed.data,
      fallbackReference,
      request.headers.get("idempotency-key"),
    );
  } catch (error) {
    console.error(
      `Cyvora ${channel} database persistence failed.`,
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse(
      { error: "Submission storage failed. Please retry; no submission was confirmed." },
      503,
    );
  }

  if (!persisted.created) {
    return jsonResponse({
      status: "persisted",
      delivery: "duplicate",
      reference: persisted.reference,
    }, 200);
  }

  try {
    await sendFeedbackEmail(parsed.data, mailConfig.config, persisted.reference);
    await updateNotificationStatus(channel, persisted.reference, "accepted");
  } catch (error) {
    const errorCode = safeSmtpErrorCode(error);
    console.error(
      `Cyvora ${channel} email delivery failed.`,
      errorCode,
    );
    await updateNotificationStatus(
      channel,
      persisted.reference,
      "failed",
      errorCode,
    );
    return jsonResponse({
      status: "persisted",
      delivery: "failed",
      reference: persisted.reference,
    }, 202);
  }

  return jsonResponse({
    status: "persisted",
    delivery: "accepted",
    reference: persisted.reference,
  }, 200);
}
