"use client";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { FeedbackChannel } from "@/lib/feedback/rate-limit";

export function FeedbackConfirmation({ channel }: { channel: FeedbackChannel }) {
  const subscribe = useCallback(() => () => {}, []);
  const getSnapshot = useCallback(() => {
    try {
      const storedReference = sessionStorage.getItem(`cyvora:${channel}:reference`);
      const storedDelivery = sessionStorage.getItem(`cyvora:${channel}:delivery`);
      return storedReference && /^CVR-[0-9A-F]{32}$/.test(storedReference)
        ? `${storedReference}|${storedDelivery || "unknown"}`
        : null;
    } catch {
      return null;
    }
  }, [channel]);
  const confirmation = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const [reference, delivery] = confirmation?.split("|") ?? [null, null];
  const isSecurity = channel === "security";

  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <section className="confirmation-card" aria-live="polite">
          {reference ? (
            <>
              {delivery === "accepted"
                ? <CheckCircle2 aria-hidden="true" size={32} />
                : <AlertCircle aria-hidden="true" size={32} />}
              <p className="eyebrow">{channel === "security" ? "SECURITY REPORT" : "FEEDBACK CENTER"}</p>
              <h1>
                {delivery === "accepted"
                  ? isSecurity
                    ? "Your security report was stored privately."
                    : "Your feedback was accepted for email delivery."
                  : delivery === "failed"
                    ? isSecurity
                      ? "Your report is stored privately, but email delivery could not be confirmed."
                      : "Your feedback is stored, but email delivery could not be confirmed."
                    : delivery === "not_configured"
                      ? "Email delivery is not configured."
                      : delivery === "duplicate"
                        ? "This submission was already stored."
                        : "Submission status is not confirmed."}
              </h1>
              {delivery === "accepted" ? (
                <p>
                  The configured recipient mail server accepted an acknowledgement.
                  This does not confirm final inbox delivery or review.
                </p>
              ) : delivery === "failed" ? (
                <p>
                  The submission is stored, but email delivery could not be confirmed.
                  It may be retried by an authorized notification process.
                </p>
              ) : delivery === "not_configured" ? (
                <p>
                  The submission is stored, but email acknowledgement is not configured.
                  No email delivery has occurred.
                </p>
              ) : delivery === "duplicate" ? (
                <p>
                  This submission matched an earlier stored submission. No duplicate
                  acknowledgement was sent.
                </p>
              ) : (
                <p>The submission is stored. Email delivery status is unavailable.</p>
              )}
              <p className="confirmation-reference">
                Reference: <strong>{reference}</strong>
              </p>
              <p>
                {isSecurity
                  ? "No report status or response time is available through this site. Do not repost vulnerability details publicly."
                  : "This site does not provide status tracking. If you retry after an uncertain connection failure, the mailbox may receive a duplicate."}
              </p>
            </>
          ) : (
            <>
              <h1>No submission confirmation is available.</h1>
              <p>
                This browser has no valid reference for this page. Do not assume
                a submission was accepted. Return to the form and submit only if
                needed.
              </p>
            </>
          )}
          <Link className="button button-secondary" href={channel === "security" ? "/security/report" : "/feedback"}>
            Return to {channel === "security" ? "security reporting" : "feedback"}
          </Link>
        </section>
      </div>
    </main>
  );
}
