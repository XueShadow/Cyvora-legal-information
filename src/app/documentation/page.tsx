import Link from "next/link";
import { ArrowRight, BookOpenText } from "lucide-react";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/documentation",
  "Documentation",
  "Guides for installing, scanning, and troubleshooting the Cyvora Android app.",
);

const articles = [
  {
    href: "/documentation/getting-started",
    title: "Getting started",
    text: "Availability, installation, sign-in, and what to expect.",
    tag: "Guide",
  },
  {
    href: "/documentation/quick-scan",
    title: "Using Quick Scan",
    text: "What you can scan, how optional AI works, and interpreting results.",
    tag: "Feature",
  },
  {
    href: "/documentation/family-safety",
    title: "Family safety",
    text: "Understand invitations, family roles, and the feature boundaries.",
    tag: "Feature",
  },
  {
    href: "/documentation/troubleshooting",
    title: "Troubleshooting",
    text: "Common setup, account, and scan-status questions.",
    tag: "Help",
  },
];

export default function DocumentationPage() {
  return (
    <main className="page-main" id="main-content">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">DOCUMENTATION</p>
          <h1>Helpful, honest guides.</h1>
          <p className="page-intro">
            Practical documentation for the current Android project, with
            source and service limitations clearly identified.
          </p>
        </header>
        <div className="docs-article-grid">
          {articles.map((article) => (
            <Link className="docs-article-card" href={article.href} key={article.href}>
              <div className="docs-article-icon"><BookOpenText size={22} /></div>
              <span className="eyebrow">{article.tag}</span>
              <h2>{article.title}</h2>
              <p>{article.text}</p>
              <span className="text-link">Read guide <ArrowRight size={15} /></span>
            </Link>
          ))}
        </div>
        <div className="notice notice-info">
          <BookOpenText aria-hidden="true" size={18} />
          <p>These guides are not a substitute for reviewed legal policies or verified release instructions.</p>
        </div>
      </div>
    </main>
  );
}
