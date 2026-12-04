import Link from "next/link";
import type { PageLink, SitePage } from "@/content/site-pages";

function ContentLink({ link }: { link: PageLink }) {
  if (link.href.startsWith("mailto:")) {
    return <a href={link.href}>{link.label}</a>;
  }
  if (link.external || link.href.startsWith("http")) {
    return (
      <a href={link.href} rel="noreferrer" target="_blank">
        {link.label}
        <span aria-hidden="true"> ↗</span>
      </a>
    );
  }
  return <Link href={link.href}>{link.label}</Link>;
}

export function PageContent({ page }: { page: SitePage }) {
  return (
    <main className="page-main">
      <div className="page-container">
        <header className="page-heading">
          <p className="eyebrow">{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p className="page-intro">{page.intro}</p>
          {page.status ? <p className="status-pill">{page.status}</p> : null}
        </header>

        {page.draft ? (
          <aside className="draft-banner" role="note">
            <strong>Draft — not legally approved.</strong>{" "}
            Do not use this page as final policy or configure it for signup
            consent. No effective date or approved policy version has been
            assigned. Review the open items before publication.
          </aside>
        ) : null}

        <div className="content-sections">
          {page.sections.map((section, index) => (
            <section className="content-section" key={`${section.heading}-${index}`}>
              <h2>{section.heading}</h2>
              {section.body?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets ? (
                <ul>
                  {section.bullets.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : null}
              {section.note ? <p className="inline-note">{section.note}</p> : null}
              {section.links ? (
                <div className="related-links">
                  {section.links.map((link) => <ContentLink key={link.href} link={link} />)}
                </div>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
