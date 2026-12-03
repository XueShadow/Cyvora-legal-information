import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { repositoryUrl } from "@/lib/site-config";

const footerGroups = [
  {
    title: "Product",
    links: [
      ["Application", "/application"],
      ["Features", "/features"],
      ["Security", "/security"],
      ["Permissions", "/permissions"],
      ["Download", "/download"],
    ],
  },
  {
    title: "Resources",
    links: [
      ["Documentation", "/documentation"],
      ["Installation", "/installation"],
      ["FAQ", "/faq"],
      ["Support", "/support"],
      ["Feedback", "/feedback"],
    ],
  },
  {
    title: "Cyvora",
    links: [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["Legal Center", "/legal"],
      ["Security disclosure", "/legal/security-disclosure"],
      ["GitHub", repositoryUrl],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Link aria-label="Cyvora home" className="brand footer-brand" href="/">
            <BrandMark className="brand-icon" />
            <span>cyvora</span>
          </Link>
          <p>
            A cautious way to review suspicious messages and links. Analysis is
            guidance, not a guarantee.
          </p>
        </div>
        {footerGroups.map((group) => (
          <div className="footer-group" key={group.title}>
            <h2>{group.title}</h2>
            {group.links.map(([label, href]) =>
              href.startsWith("http") ? (
                <a href={href} key={href} rel="noreferrer" target="_blank">
                  {label}
                </a>
              ) : (
                <Link href={href} key={href}>
                  {label}
                </Link>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Cyvora · Independent developer project</span>
        <Link href="/legal/privacy-policy">Privacy draft</Link>
        <Link href="/legal/terms-of-service">Terms draft</Link>
      </div>
    </footer>
  );
}
