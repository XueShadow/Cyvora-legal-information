import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import GettingStarted from "@/content/docs/getting-started.mdx";
import QuickScan from "@/content/docs/quick-scan.mdx";
import FamilySafety from "@/content/docs/family-safety.mdx";
import Troubleshooting from "@/content/docs/troubleshooting.mdx";
import { createPageMetadata } from "@/lib/site-config";

const articles = {
  "getting-started": {
    title: "Getting started",
    description: "Availability, installation, sign-in, and what to expect.",
    Component: GettingStarted,
  },
  "quick-scan": {
    title: "Using Quick Scan",
    description: "What you can scan, optional AI analysis, and interpreting results.",
    Component: QuickScan,
  },
  "family-safety": {
    title: "Family safety",
    description: "Invitations, family roles, and feature boundaries.",
    Component: FamilySafety,
  },
  troubleshooting: {
    title: "Troubleshooting",
    description: "Common setup, account, and scan-status questions.",
    Component: Troubleshooting,
  },
};

type ArticleSlug = keyof typeof articles;

export function generateStaticParams(): { slug: ArticleSlug }[] {
  return Object.keys(articles).map((slug) => ({ slug: slug as ArticleSlug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = articles[slug as ArticleSlug];
  return article
    ? createPageMetadata(`/documentation/${slug}`, article.title, article.description)
    : {};
}

export default async function DocumentationArticle({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = articles[slug as ArticleSlug];
  if (!article) notFound();
  const Article = article.Component;

  return (
    <main className="page-main docs-page" id="main-content">
      <div className="page-container">
        <Link className="back-link" href="/documentation">← All documentation</Link>
        <article className="docs-article">
          <header className="page-heading">
            <p className="eyebrow">DOCUMENTATION</p>
            <h1>{article.title}</h1>
            <p className="page-intro">{article.description}</p>
          </header>
          <div className="mdx-content"><Article /></div>
        </article>
        <aside className="docs-sidebar">
          <h2>On this page</h2>
          <p>Use headings to scan the guide. For a specific answer, browse the FAQ or search the site.</p>
          <Link className="text-link" href="/faq">Browse FAQ →</Link>
          <Link className="text-link" href="/search">Search help →</Link>
        </aside>
      </div>
    </main>
  );
}
