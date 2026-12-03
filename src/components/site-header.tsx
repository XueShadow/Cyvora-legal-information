"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { useState } from "react";
import { BrandMark } from "@/components/brand-mark";

const navigation = [
  { label: "Product", href: "/application" },
  { label: "Features", href: "/features" },
  { label: "Security", href: "/security" },
  { label: "Download", href: "/download" },
  { label: "Docs", href: "/documentation" },
  { label: "Support", href: "/support" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link
          aria-label="Cyvora home"
          className="brand"
          href="/"
          onClick={() => setMenuOpen(false)}
        >
          <BrandMark className="brand-icon" />
          <span>cyvora</span>
        </Link>

        <nav aria-label="Main navigation" className="desktop-nav">
          {navigation.map((item) => (
            <Link
              aria-current={pathname === item.href ? "page" : undefined}
              className="nav-link"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          <Link aria-label="Search the website" className="icon-link" href="/search">
            <Search aria-hidden="true" size={19} />
          </Link>
          <Link className="button button-small button-primary header-download" href="/download">
            Get the app
          </Link>
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            className="mobile-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav aria-label="Mobile navigation" className="mobile-nav">
          {[...navigation, { label: "Feedback", href: "/feedback" }].map((item) => (
            <Link
              aria-current={pathname === item.href ? "page" : undefined}
              className="mobile-nav-link"
              href={item.href}
              key={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
