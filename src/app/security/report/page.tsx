import { AlertTriangle, ShieldCheck } from "lucide-react";
import { SecurityReportForm } from "@/components/feedback-form";
import { getFeedbackMailConfig } from "@/lib/feedback/mail";
import { isFeedbackRateLimitConfigured } from "@/lib/feedback/rate-limit";
import { getDatabaseConfig } from "@/lib/database";
import { createPageMetadata, getSiteOrigin } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/security/report",
  "Private security reporting",
  "Submit a security report through Cyvora's separately configured private reporting mailbox.",
  { noIndex: true },
);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function SecurityReportPage() {
  const mailReady = getFeedbackMailConfig("security").state === "configured";
  const databaseReady =
    getDatabaseConfig().state === "configured" && process.env.DATABASE_SSL === "true";
  const rateLimitReady = isFeedbackRateLimitConfigured();
  const originReady = getSiteOrigin() !== null;
  const deliveryReady = mailReady && databaseReady && rateLimitReady && originReady;

  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">PRIVATE SECURITY REPORTING</p>
          <h1>Report a security concern privately.</h1>
          <p className="page-intro">
            This form sends reports to a separately configured security mailbox.
            It does not create a public issue or publish a report.
          </p>
        </header>
        <div className="feedback-layout">
          <section aria-label="Private security report form" className="feedback-main">
            <div className="notice notice-warning">
              <AlertTriangle aria-hidden="true" size={19} />
              <p>{deliveryReady
                ? "Private email, storage, and durable rate-limit settings are present. Connectivity and delivery are checked for each submission; the form will show an error if a required service is unavailable."
                : "Private email, database storage, or durable rate limiting is not configured. Do not submit sensitive vulnerability details until the operator confirms the channel is available."}</p>
            </div>
            <SecurityReportForm />
          </section>
          <aside className="feedback-aside">
            <div className="aside-icon"><ShieldCheck size={22} /></div>
            <h2>Report safely</h2>
            <ul>
              <li>Only test systems you own or have explicit permission to assess.</li>
              <li>Do not access, modify, or disclose other people&apos;s data.</li>
              <li>Do not include credentials, tokens, personal data, or unnecessary exploit details.</li>
              <li>This draft does not grant safe harbor or promise response times.</li>
            </ul>
          </aside>
        </div>
      </div>
    </main>
  );
}
