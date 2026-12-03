import type { Metadata } from "next";
import { z } from "zod";

const publicUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    const url = new URL(value);
    const secureOrigin = url.protocol === "https:" || url.hostname === "localhost";
    return secureOrigin &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password;
  }, {
    message: "NEXT_PUBLIC_SITE_URL must use HTTPS outside localhost.",
  })
  .transform((value) => value.replace(/\/+$/, ""));

export function getSiteOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) {
    return process.env.NODE_ENV === "development"
      ? "http://localhost:3000"
      : null;
  }

  const parsed = publicUrlSchema.safeParse(configured);
  if (!parsed.success) {
    throw new Error("NEXT_PUBLIC_SITE_URL is invalid; configure an HTTPS site origin.");
  }
  return parsed.data;
}

export function isRequestOriginAllowed(requestOrigin: string | null): boolean {
  const expectedOrigin = getSiteOrigin();
  if (!expectedOrigin || !requestOrigin) return false;
  try {
    const origin = new URL(requestOrigin).origin;
    if (origin === expectedOrigin) return true;
    if (process.env.NODE_ENV === "development") {
      return ["http://127.0.0.1:3000", "http://localhost:3000"].includes(origin);
    }
    return false;
  } catch {
    return false;
  }
}

export function getCanonicalUrl(path: string): string | undefined {
  const origin = getSiteOrigin();
  if (!origin) return undefined;
  const normalizedPath = path === "/" ? "" : `/${path.replace(/^\/+|\/+$/g, "")}`;
  return `${origin}${normalizedPath}`;
}

export function getPublicContactEmail(
  name: "NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL" | "NEXT_PUBLIC_SUPPORT_EMAIL" | "NEXT_PUBLIC_SECURITY_EMAIL",
): string | null {
  const value = process.env[name]?.trim();
  if (!value) return null;
  const parsed = z.email().safeParse(value);
  if (!parsed.success) throw new Error(`${name} must be a valid email address.`);
  return parsed.data;
}

export const siteName = "Cyvora";
export const repositoryUrl = "https://github.com/XueShadow/Cyvora";

export function createPageMetadata(
  path: string,
  title: string,
  description: string,
  options: { noIndex?: boolean; type?: "website" | "article" } = {},
): Metadata {
  const canonical = getCanonicalUrl(path);
  return {
    title,
    description,
    ...(canonical ? { alternates: { canonical } } : {}),
    ...(options.noIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      siteName,
      type: options.type ?? "website",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}
