"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { feedbackSchema, type FeedbackSubmission } from "@/lib/feedback/schema";

const categories = [
  ["bug_report", "Bug report"],
  ["suggestion", "Suggestion"],
  ["feature_request", "Feature request"],
  ["other", "Other"],
  ["security_report", "Security report"],
] as const;

export function FeedbackForm() {
  const [result, setResult] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<FeedbackSubmission>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      category: "bug_report",
      subject: "",
      description: "",
      replyEmail: "",
      appVersion: "",
      androidVersion: "",
      deviceModel: "",
    },
  });

  async function submitFeedback(values: FeedbackSubmission) {
    setResult(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("status" in payload) ||
        payload.status !== "submitted"
      ) {
        const message = typeof payload === "object" && payload !== null && "error" in payload &&
          typeof payload.error === "string"
          ? payload.error
          : "Feedback could not be delivered. Please try again later.";
        setResult({ kind: "error", message });
        return;
      }
      setResult({
        kind: "success",
        message: "Your feedback was delivered to the configured Cyvora team mailbox.",
      });
    } catch {
      setResult({ kind: "error", message: "Feedback could not be delivered. Please try again later." });
    }
  }

  return (
    <form className="feedback-form" onSubmit={handleSubmit(submitFeedback)} noValidate>
      <div className="form-grid">
        <label className="field-label">
          What is this about? <span aria-hidden="true">*</span>
          <select {...register("category")}>
            {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {errors.category ? <span className="field-error">{errors.category.message}</span> : null}
        </label>
        <label className="field-label">
          Subject <span aria-hidden="true">*</span>
          <input maxLength={120} {...register("subject")} />
          {errors.subject ? <span className="field-error">{errors.subject.message}</span> : null}
        </label>
      </div>
      <label className="field-label">
        Description <span aria-hidden="true">*</span>
        <textarea
          maxLength={5000}
          placeholder="Describe the issue or idea. Please do not include passwords, one-time codes, private messages, or session tokens."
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
      </div>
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
      <div className="notice notice-info">
        <AlertCircle aria-hidden="true" size={18} />
        <p>
          Security reports are routed to a separate mailbox when configured.
          Do not include exploit details or sensitive personal data here. This
          site does not store submissions in a public list.
        </p>
      </div>
      <p className="privacy-form-note">
        The form sends your submission to a configured team mailbox. See the{" "}
        <Link href="/feedback/privacy">Feedback Privacy Notice draft</Link>.
      </p>
      {result ? (
        <div className={`notice ${result.kind === "success" ? "notice-success" : "notice-error"}`} role="status">
          {result.kind === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <p>{result.message}</p>
        </div>
      ) : null}
      <button className="button button-primary" disabled={isSubmitting} type="submit">
        <Send aria-hidden="true" size={17} />
        {isSubmitting ? "Sending…" : "Submit feedback"}
      </button>
    </form>
  );
}
