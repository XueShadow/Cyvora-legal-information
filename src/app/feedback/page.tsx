import Link from "next/link";
import { AlertTriangle, MessageSquareText } from "lucide-react";
import { FeedbackForm } from "@/components/feedback-form";
import { getFeedbackMailConfig } from "@/lib/feedback/mail";
import { isFeedbackRateLimitConfigured } from "@/lib/feedback/rate-limit";
import { getDatabaseConfig } from "@/lib/database";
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
  const databaseReady =
    getDatabaseConfig().state === "configured" && process.env.DATABASE_SSL === "true";
  const rateLimitReady = isFeedbackRateLimitConfigured();
  const originReady = getSiteOrigin() !== null;
  const deliveryReady = mailReady && databaseReady && rateLimitReady && originReady;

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
                ? "Email, storage, and durable rate-limit settings are present. Connectivity and delivery are checked for each submission; the form will show an error if a required service is unavailable."
                : "Email delivery, database storage, or durable rate limiting is not configured. Submissions will be rejected until all required settings are present; no success confirmation will be shown."}</p>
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
