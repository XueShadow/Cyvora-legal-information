"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { faqItems } from "@/content/faq";
import { searchDocuments } from "@/content/site-pages";

const documents = [
  {
    title: "Getting started",
    description: "Availability, installation, sign-in, and what to expect.",
    text: "documentation install APK Android minimum version registration sign in",
    href: "/documentation/getting-started",
    category: "Documentation",
  },
  {
    title: "Using Quick Scan",
    description: "What you can scan, optional AI analysis, and interpreting results.",
    text: "documentation scan message text URL AI privacy analysis results",
    href: "/documentation/quick-scan",
    category: "Documentation",
  },
  {
    title: "Family safety",
    description: "Invitations, family roles, and feature boundaries.",
    text: "documentation family invitations roles consent children sharing",
    href: "/documentation/family-safety",
    category: "Documentation",
  },
  {
    title: "Troubleshooting",
    description: "Common setup, account, and scan-status questions.",
    text: "documentation troubleshooting queued scan login account",
    href: "/documentation/troubleshooting",
    category: "Documentation",
  },
  ...searchDocuments.map((document) => ({
    title: document.title,
    description: document.description,
    text: `${document.category} ${document.text}`,
    href: document.path,
    category: document.category,
  })),
  ...faqItems.map((item) => ({
    title: item.question,
    description: item.answer,
    text: `${item.category} ${item.question} ${item.answer}`,
    href: "/faq",
    category: "FAQ",
  })),
];

export function SearchPanel() {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.toLocaleLowerCase().trim();
  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  const results = useMemo(() => {
    const queryTerms = normalizedQuery.split(/\s+/).filter(Boolean);
    if (!queryTerms.length) return [];
    return documents
      .map((document) => {
        const title = document.title.toLocaleLowerCase();
        const description = document.description.toLocaleLowerCase();
        const text = document.text.toLocaleLowerCase();
        const matches = queryTerms.every((term) =>
          title.includes(term) || description.includes(term) || text.includes(term)
        );
        const score = queryTerms.reduce((total, term) =>
          total + (title.includes(term) ? 5 : 0) +
            (description.includes(term) ? 2 : 0) +
            (text.includes(term) ? 1 : 0), 0);
        return { ...document, matches, score };
      })
      .filter((document) => document.matches)
      .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
      .slice(0, 20);
  }, [normalizedQuery]);

  return (
    <div className="search-panel">
      <label className="search-input-wrap">
        <Search aria-hidden="true" size={20} />
        <span className="sr-only">Search Cyvora pages and help</span>
        <input
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search pages, features, privacy, help..."
          type="search"
          value={query}
        />
        <kbd>Enter a topic</kbd>
      </label>
      <p aria-live="polite" className="search-result-count">
        {terms.length
          ? `${results.length} result${results.length === 1 ? "" : "s"}`
          : "Start typing to search the site and FAQ."}
      </p>
      {terms.length && results.length ? (
        <ul className="search-results">
          {results.map((result, index) => (
            <li key={`${result.href}-${result.title}-${index}`}>
              <Link href={result.href}>
                <span className="eyebrow">{result.category}</span>
                <strong>{result.title}</strong>
                <span>{result.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {terms.length && !results.length ? (
        <div className="empty-state">
          <h2>No matching pages</h2>
          <p>Try a shorter phrase such as “scan”, “privacy”, or “download”.</p>
        </div>
      ) : null}
    </div>
  );
}
