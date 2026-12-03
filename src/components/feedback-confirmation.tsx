"use client";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { FeedbackChannel } from "@/lib/feedback/rate-limit";

export function FeedbackConfirmation({ channel }: { channel: FeedbackChannel }) {
  const subscribe = useCallback(() => () => {}, []);
  const getSnapshot = useCallback(() => {
    try {
      const storedReference = sessionStorage.getItem(`cyvora:${channel}:reference`);
      return storedReference && /^CVR-[0-9A-F]{32}$/.test(storedReference)
        ? storedReference
        : null;
    } catch {
      return null;
    }
  }, [channel]);
  const reference = useSyncExternalStore(subscribe, getSnapshot, () => null);

  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <section className="confirmation-card" aria-live="polite">
          {reference ? (
            <>
              <CheckCircle2 aria-hidden="true" size={32} />
              <p className="eyebrow">{channel === "security" ? "SECURITY REPORT" : "FEEDBACK CENTER"}</p>
              <h1>{channel === "security" ? "Your report was accepted for private email delivery." : "Your feedback was accepted for email delivery."}</h1>
              <p>
                The configured recipient mail server accepted this message. This
                does not confirm final inbox delivery or indicate that it has
                been reviewed.
              </p>
              <p className="confirmation-reference">
                Reference: <strong>{reference}</strong>
              </p>
              <p>
                {channel === "security"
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
