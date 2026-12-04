import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSiteOrigin, siteName } from "@/lib/site-config";
import "./globals.css";

export const dynamic = "force-dynamic";

const origin = getSiteOrigin();

export const metadata: Metadata = {
  metadataBase: origin ? new URL(origin) : undefined,
  title: {
    default: "Cyvora — Pause before you tap",
    template: "%s | Cyvora",
  },
  description:
    "An evidence-based guide to the Cyvora Android security app, product status, privacy, and support.",
  applicationName: siteName,
  robots: origin
    ? { index: true, follow: true, googleBot: { index: true, follow: true } }
    : { index: false, follow: false, googleBot: { index: false, follow: false } },
  openGraph: {
    type: "website",
    siteName,
    title: "Cyvora — Pause before you tap",
    description:
      "An evidence-based guide to the Cyvora Android security app, product status, privacy, and support.",
  },
  twitter: {
    card: "summary",
    title: "Cyvora — Pause before you tap",
    description: "An evidence-based guide to the Cyvora Android security app.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f6f7f5",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
