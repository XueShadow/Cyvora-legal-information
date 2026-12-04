import { afterEach, describe, expect, it, vi } from "vitest";
import { sitePages } from "@/content/site-pages";
import { getPageWithPublicContacts } from "@/lib/contact-pages";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("public contact pages", () => {
  it("renders configured support and privacy addresses on support", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "support@example.com");
    vi.stubEnv("NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL", "privacy@example.com");

    const page = getPageWithPublicContacts("support", sitePages.support);

    expect(page.status).toBe("Support email configured");
    expect(page.intro).toContain("response times are not guaranteed");
    expect(page.sections[1].links).toEqual(
      expect.arrayContaining([
        { label: "support@example.com", href: "mailto:support@example.com" },
        { label: "privacy@example.com", href: "mailto:privacy@example.com" },
      ]),
    );
    expect(page.sections[1].body?.join(" ")).not.toContain("No public privacy contact");
  });

  it("renders all configured addresses on contact without claiming a secure email channel", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "support@example.com");
    vi.stubEnv("NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL", "privacy@example.com");
    vi.stubEnv("NEXT_PUBLIC_SECURITY_EMAIL", "security@example.com");

    const page = getPageWithPublicContacts("contact", sitePages.contact);

    expect(page.intro).toContain("response times are not guaranteed");
    expect(page.sections[0].links).toContainEqual({
      label: "privacy@example.com",
      href: "mailto:privacy@example.com",
    });
    expect(page.sections[1].links).toEqual(
      expect.arrayContaining([
        { label: "support@example.com", href: "mailto:support@example.com" },
        { label: "security@example.com", href: "mailto:security@example.com" },
      ]),
    );
    expect(page.sections[1].body?.join(" ")).toContain(
      "request a secure channel before sharing sensitive details",
    );
  });
});
