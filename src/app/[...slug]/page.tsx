import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContent } from "@/components/page-content";
import { sitePages, staticRouteSlugs } from "@/content/site-pages";
import { getPageWithPublicContacts } from "@/lib/contact-pages";
import { getSiteOrigin } from "@/lib/site-config";

type RouteParams = { slug: string[] };

export const dynamicParams = false;

export function generateStaticParams(): RouteParams[] {
  return staticRouteSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const path = slug.join("/");
  const page = sitePages[path];
  if (!page) return {};
  const origin = getSiteOrigin();

  return {
    title: page.title,
    description: page.description,
    alternates: origin ? { canonical: `${origin}/${path}` } : undefined,
    ...(page.draft ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: page.title,
      description: page.description,
      type: "article",
    },
  };
}

export default async function ContentRoute({ params }: { params: Promise<RouteParams> }) {
  const { slug } = await params;
  const path = slug.join("/");
  const page = sitePages[path];
  if (!page) notFound();
  return <PageContent page={getPageWithPublicContacts(path, page)} />;
}
