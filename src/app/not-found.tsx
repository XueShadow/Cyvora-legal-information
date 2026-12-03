import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";

export default function NotFound() {
  return (
    <main className="page-main" id="main-content">
      <div className="empty-state not-found-state">
        <p className="eyebrow">404 · NOT FOUND</p>
        <h1>That page isn&apos;t here.</h1>
        <p>The address may have changed, or the page may not exist.</p>
        <div className="button-row">
          <Link className="button button-primary" href="/">
            <ArrowLeft size={17} /> Back to home
          </Link>
          <Link className="button button-secondary" href="/search">
            <Search size={17} /> Search the site
          </Link>
        </div>
      </div>
    </main>
  );
}
