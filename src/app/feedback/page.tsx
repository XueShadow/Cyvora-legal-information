import Link from "next/link";
import { AlertTriangle, MessageSquareText } from "lucide-react";
import { FeedbackForm } from "@/components/feedback-form";
import { getFeedbackMailConfig } from "@/lib/feedback/mail";
import { isFeedbackRateLimitConfigured } from "@/lib/feedback/rate-limit";
import { createPageMetadata, getSiteOrigin } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/feedback",
  "Feedback Center",
  "Send a Cyvora bug report, suggestion, or product question.",
);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function FeedbackPage() {
  const mailReady = getFeedbackMailConfig("feedback").state === "configured";
  const rateLimitReady = isFeedbackRateLimitConfigured();
  const originReady = getSiteOrigin() !== null;
  const deliveryReady = mailReady && rateLimitReady && originReady;

  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">FEEDBACK CENTER</p>
          <h1>Help make Cyvora clearer and better.</h1>
          <p className="page-intro">
            Share a non-sensitive bug report, suggestion, or question. The form
            does not accept files or screenshots.
          </p>
        </header>
        <div className="feedback-layout">
          <section aria-label="Feedback form" className="feedback-main">
            <div className="notice notice-warning">
              <AlertTriangle aria-hidden="true" size={19} />
              <p>{deliveryReady
                ? "Email delivery and durable rate-limit settings are present. Service health and delivery are still checked for each submission; the form will show an error if delivery fails."
                : "Email delivery and durable rate limiting are not fully configured here. Submissions will fail explicitly until the operator configures both services; no success message will be shown."}</p>
            </div>
            <FeedbackForm />
          </section>
          <aside className="feedback-aside">
            <div className="aside-icon"><MessageSquareText size={22} /></div>
            <h2>Before you send</h2>
            <ul>
              <li>Never include passwords, OTPs, auth tokens, or private messages.</li>
              <li>Do not attach files; attachments are not accepted.</li>
              <li>Do not submit detailed security vulnerability information here.</li>
              <li>Leave optional device information blank if you are unsure.</li>
            </ul>
            <Link className="text-link" href="/support">Visit support resources →</Link>
            <Link className="text-link" href="/security/report">Report a security concern privately →</Link>
            <Link className="text-link" href="/feedback/privacy">Read feedback privacy notice →</Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
