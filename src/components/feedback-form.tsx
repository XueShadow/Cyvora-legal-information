"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import {
  feedbackSchema,
  securityReportSchema,
  type FeedbackSubmission,
} from "@/lib/feedback/schema";
import type { FeedbackChannel } from "@/lib/feedback/rate-limit";

const categories = [
  ["bug_report", "Bug report"],
  ["suggestion", "Suggestion"],
  ["feature_request", "Feature request"],
  ["other", "Other"],
] as const;

let submissionCounter = 0;

type FormResult = { kind: "success" | "error"; message: string };

function FeedbackSubmissionForm({ channel }: { channel: FeedbackChannel }) {
  const router = useRouter();
  const [result, setResult] = useState<FormResult | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const schema = channel === "feedback" ? feedbackSchema : securityReportSchema;
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<FeedbackSubmission>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: channel === "security" ? "security_report" : "bug_report",
      subject: "",
      description: "",
      replyEmail: "",
      appVersion: "",
      androidVersion: "",
      deviceModel: "",
      website: "",
    },
  });

  async function submitFeedback(values: FeedbackSubmission) {
    setResult(null);
    const requestIdempotencyKey =
      idempotencyKey ||
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replaceAll("-", "")
        : `submission-${channel}-${++submissionCounter}`);
    if (!idempotencyKey) setIdempotencyKey(requestIdempotencyKey);
    try {
      const response = await fetch(
        channel === "security" ? "/api/security-report" : "/api/feedback",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": requestIdempotencyKey,
          },
          body: JSON.stringify(values),
        },
      );
      const payload: unknown = await response.json();
      const reference = typeof payload === "object" && payload !== null &&
        "reference" in payload && typeof payload.reference === "string" &&
        /^CVR-[0-9A-F]{32}$/.test(payload.reference)
        ? payload.reference
        : null;
      const delivery = typeof payload === "object" && payload !== null &&
        "delivery" in payload && typeof payload.delivery === "string"
        ? payload.delivery
        : "unknown";

      if (delivery === "not_configured") {
        setResult({
          kind: "error",
          message: "Email delivery is unavailable. No submission was confirmed; please try again later.",
        });
        return;
      }
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("status" in payload) ||
        payload.status !== "persisted" ||
        !reference
      ) {
        const message = typeof payload === "object" && payload !== null && "error" in payload &&
          typeof payload.error === "string"
          ? payload.error
          : "Delivery could not be confirmed. Retry is available; a duplicate may be received if the mail server accepted the earlier attempt.";
        setResult({ kind: "error", message });
        return;
      }

      const confirmationPath = channel === "security"
        ? "/security/confirmation"
        : "/feedback/confirmation";
      try {
        sessionStorage.setItem(`cyvora:${channel}:reference`, reference);
        sessionStorage.setItem(`cyvora:${channel}:delivery`, delivery);
      } catch {
        setResult({
          kind: "success",
          message: `The recipient mail server accepted your submission. Your reference is ${reference}. The browser could not save the confirmation page.`,
        });
        return;
      }
      router.replace(confirmationPath);
    } catch {
      setResult({
        kind: "error",
        message: "Delivery could not be confirmed. Retry is available; a duplicate may be received if the mail server accepted the earlier attempt.",
      });
    }
  }

  const isSecurity = channel === "security";

  return (
    <form className="feedback-form" onSubmit={handleSubmit(submitFeedback)} noValidate>
      <div aria-hidden="true" className="honeypot-field">
        <label htmlFor={`${channel}-website`}>Leave this field empty</label>
        <input
          autoComplete="off"
          id={`${channel}-website`}
          tabIndex={-1}
          type="text"
          {...register("website")}
        />
      </div>
      {isSecurity ? (
        <input type="hidden" value="security_report" {...register("category")} />
      ) : (
        <label className="field-label">
          What is this about? <span aria-hidden="true">*</span>
          <select {...register("category")}>
            {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {errors.category ? <span className="field-error">{errors.category.message}</span> : null}
        </label>
      )}
      <label className="field-label">
        Subject <span aria-hidden="true">*</span>
        <input maxLength={120} {...register("subject")} />
        {errors.subject ? <span className="field-error">{errors.subject.message}</span> : null}
      </label>
      <label className="field-label">
        {isSecurity ? "Security report" : "Description"} <span aria-hidden="true">*</span>
        <textarea
          maxLength={5000}
          placeholder={isSecurity
            ? "Describe the issue and affected component. Do not include passwords, tokens, personal data, or exploit payloads that are not necessary for initial triage."
            : "Describe the issue or idea. Please do not include passwords, one-time codes, private messages, or session tokens."}
          rows={7}
          {...register("description")}
        />
        <span className="field-hint">20–5,000 characters · no attachments</span>
        {errors.description ? <span className="field-error">{errors.description.message}</span> : null}
      </label>
      <div className="form-grid">
        <label className="field-label">
          Reply email <span className="optional-label">Optional</span>
          <input autoComplete="email" maxLength={254} type="email" {...register("replyEmail")} />
          {errors.replyEmail ? <span className="field-error">{errors.replyEmail.message}</span> : null}
        </label>
        {!isSecurity ? (
          <>
            <label className="field-label">
              App version <span className="optional-label">Optional</span>
              <input maxLength={100} placeholder="Only if known" {...register("appVersion")} />
            </label>
            <label className="field-label">
              Android version <span className="optional-label">Optional</span>
              <input maxLength={100} placeholder="Only if known" {...register("androidVersion")} />
            </label>
            <label className="field-label">
              Device model <span className="optional-label">Optional</span>
              <input maxLength={100} placeholder="Only if known" {...register("deviceModel")} />
            </label>
          </>
        ) : null}
      </div>
      {!isSecurity ? (
        <fieldset className="rating-fieldset">
          <legend>How was your experience? <span className="optional-label">Optional</span></legend>
          <div className="rating-options">
            {[1, 2, 3, 4, 5].map((rating) => (
              <label key={rating}>
                <input
                  type="radio"
                  value={rating}
                  {...register("rating", { valueAsNumber: true })}
                />
                <span>{rating}</span>
              </label>
            ))}
            <span className="field-hint">1 = difficult · 5 = great</span>
          </div>
        </fieldset>
      ) : (
        <div className="notice notice-info">
          <AlertCircle aria-hidden="true" size={18} />
          <p>
            Reports are sent only to the separately configured security mailbox.
            No public issue is created. Do not test systems without authorization;
            this form does not grant safe harbor or promise a response time.
          </p>
        </div>
      )}
      <p className="privacy-form-note">
        Avoid passwords, one-time codes, session tokens, and unnecessary personal
        data. See the{" "}
        <Link href="/feedback/privacy">Feedback Privacy Notice draft</Link>.
      </p>
      {result ? (
        <div
          className={`notice ${result.kind === "success" ? "notice-success" : "notice-error"}`}
          role={result.kind === "success" ? "status" : "alert"}
        >
          {result.kind === "error" ? <AlertCircle size={18} /> : null}
          <p>{result.message}</p>
        </div>
      ) : null}
      <button className="button button-primary" disabled={isSubmitting} type="submit">
        <Send aria-hidden="true" size={17} />
        {isSubmitting ? "Sending…" : result?.kind === "error" ? "Retry submission" : "Submit"}
      </button>
    </form>
  );
}

export function FeedbackForm() {
  return <FeedbackSubmissionForm channel="feedback" />;
}

export function SecurityReportForm() {
  return <FeedbackSubmissionForm channel="security" />;
}
