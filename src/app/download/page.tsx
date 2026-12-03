import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Smartphone } from "lucide-react";
import { StableReleaseCard } from "@/components/release-center";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/download",
  "Download Cyvora",
  "Check for verified Cyvora Android releases and review installation guidance.",
);
export const revalidate = 900;

export default function DownloadPage() {
  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">DOWNLOAD CENTER</p>
          <h1>Get Cyvora from a verified source.</h1>
          <p className="page-intro">
            This page offers an APK only when a published stable GitHub release
            and its repository download asset can be verified.
          </p>
        </header>
        <StableReleaseCard />
        <div className="download-grid">
          <section className="download-panel">
            <span className="feature-icon"><Smartphone aria-hidden="true" size={22} /></span>
            <h2>Android compatibility</h2>
            <p>Source configuration sets Android 8.0 (API 26) as the minimum and API 36 as the target.</p>
            <Link className="text-link" href="/compatibility">Read compatibility notes <ArrowRight size={15} /></Link>
          </section>
          <section className="download-panel">
            <span className="feature-icon feature-icon-warn"><AlertTriangle aria-hidden="true" size={22} /></span>
            <h2>Stay cautious</h2>
            <p>Do not install debug builds or APKs from mirrors as if they were official releases. Never bypass Android warnings for an unknown file.</p>
            <Link className="text-link" href="/security">Read security information <ArrowRight size={15} /></Link>
          </section>
        </div>
        <section className="content-section download-checklist">
          <h2>Before installing an APK</h2>
          <ul className="icon-list">
            <li><CheckCircle2 size={18} /> Confirm the download is linked from the official Cyvora GitHub release.</li>
            <li><CheckCircle2 size={18} /> Verify any checksum or signing details only if they are published with that release.</li>
            <li><CheckCircle2 size={18} /> Check the version and release notes before upgrading.</li>
            <li><CheckCircle2 size={18} /> Review the app permissions and privacy information before use.</li>
          </ul>
        </section>
        <p className="page-note">A local development APK is not a public release and is never substituted here.</p>
      </div>
    </main>
  );
}
