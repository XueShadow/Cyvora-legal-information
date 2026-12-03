import { FaqList } from "@/components/faq-list";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/faq",
  "Frequently asked questions",
  "Clear answers about Cyvora availability, scans, privacy, and support.",
);

export default function FaqPage() {
  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">HELP CENTER</p>
          <h1>Frequently asked questions</h1>
          <p className="page-intro">
            Answers are grounded in the current Android and backend source;
            unknown hosted behavior is called out directly.
          </p>
        </header>
        <FaqList />
      </div>
    </main>
  );
}
