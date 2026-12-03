"use client";

import { useMemo, useState } from "react";
import { faqItems } from "@/content/faq";

const categories = ["All", ...new Set(faqItems.map((item) => item.category))];

export function FaqList() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const visibleItems = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return faqItems.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesQuery = !normalized ||
        `${item.question} ${item.answer} ${item.category}`.toLocaleLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [category, query]);

  return (
    <div className="faq-browser">
      <label className="field-label faq-search">
        Filter questions
        <input
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try “account” or “retention”"
          type="search"
          value={query}
        />
      </label>
      <div aria-label="Filter by category" className="filter-chips">
        {categories.map((item) => (
          <button
            aria-pressed={category === item}
            className={`filter-chip ${category === item ? "filter-chip-active" : ""}`}
            key={item}
            onClick={() => setCategory(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="muted">
        {visibleItems.length} question{visibleItems.length === 1 ? "" : "s"}
      </p>
      <div className="faq-items">
        {visibleItems.map((item) => (
          <details className="faq-item" key={item.question}>
            <summary>
              <span className="faq-category">{item.category}</span>
              <strong>{item.question}</strong>
            </summary>
            <div className="faq-answer">
              <p>{item.answer}</p>
              {item.links?.map((link) => (
                <a className="text-link" href={link.href} key={link.href}>
                  {link.label} →
                </a>
              ))}
            </div>
          </details>
        ))}
        {visibleItems.length === 0 ? (
          <div className="empty-state">
            <h2>No matching questions</h2>
            <p>Try changing the search phrase or category.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
