import { SearchPanel } from "@/components/search-panel";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/search",
  "Search",
  "Search Cyvora product pages, documentation, FAQ, and support.",
  { noIndex: true },
);

export default function SearchPage() {
  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">SITE SEARCH</p>
          <h1>What are you looking for?</h1>
          <p className="page-intro">Search the product guide, documentation, legal drafts, and FAQs.</p>
        </header>
        <SearchPanel />
      </div>
    </main>
  );
}
