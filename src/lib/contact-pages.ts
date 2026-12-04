import type { PageLink, SitePage } from "@/content/site-pages";
import { getPublicContactEmail } from "@/lib/site-config";

function emailLink(email: string): PageLink {
  return { label: email, href: `mailto:${email}` };
}

export function getPageWithPublicContacts(path: string, page: SitePage): SitePage {
  if (path === "support") {
    const supportEmail = getPublicContactEmail("NEXT_PUBLIC_SUPPORT_EMAIL");
    const privacyEmail = getPublicContactEmail("NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL");

    return {
      ...page,
      intro: supportEmail
        ? "Self-service documentation is available below. Email support using the address listed here; response times are not guaranteed."
        : page.intro,
      status: supportEmail ? "Support email configured" : page.status,
      sections: page.sections.map((section) =>
        section.heading === "Contact and feedback"
          ? {
              ...section,
              body: [
                supportEmail
                  ? "For support, use the email address below. Do not send passwords, one-time codes, authentication tokens, private messages, or confidential screenshots."
                  : "A dedicated support email has not been configured.",
                privacyEmail
                  ? "For privacy requests, use the privacy contact below."
                  : "No public privacy contact is configured. The operator must publish a monitored privacy channel before advertising one.",
              ],
              links: [
                ...(supportEmail ? [emailLink(supportEmail)] : []),
                ...(privacyEmail ? [emailLink(privacyEmail)] : []),
                ...(section.links ?? []),
              ],
            }
          : section,
      ),
    };
  }

  if (path === "contact") {
    const supportEmail = getPublicContactEmail("NEXT_PUBLIC_SUPPORT_EMAIL");
    const privacyEmail = getPublicContactEmail("NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL");
    const securityEmail = getPublicContactEmail("NEXT_PUBLIC_SECURITY_EMAIL");
    const hasPublicContacts = Boolean(supportEmail || privacyEmail || securityEmail);

    return {
      ...page,
      intro: hasPublicContacts
        ? "Cyvora is an individual developer project. Available public contact channels are listed below; response times are not guaranteed."
        : page.intro,
      sections: page.sections.map((section) => {
        if (section.heading === "Privacy requests") {
          return {
            ...section,
            body: [
              privacyEmail
                ? "For privacy requests, contact the address below. Do not include passwords or authentication codes."
                : "Privacy contact: unavailable. Configure a monitored privacy email before publishing or advertising this channel.",
            ],
            links: privacyEmail ? [emailLink(privacyEmail)] : section.links,
          };
        }

        if (section.heading === "Support and security reports") {
          return {
            ...section,
            body: [
              supportEmail
                ? "For support requests, contact the address below. Do not send passwords, one-time codes, or authentication tokens."
                : "A dedicated support mailbox is not configured.",
              securityEmail
                ? "For security disclosures, contact the security address below. Do not include credentials or personal data; request a secure channel before sharing sensitive details."
                : "A dedicated security-disclosure address is not configured. Do not publish sensitive vulnerability details in public issues.",
            ],
            links: [
              ...(supportEmail ? [emailLink(supportEmail)] : []),
              ...(securityEmail ? [emailLink(securityEmail)] : []),
              ...(section.links ?? []),
            ],
          };
        }

        return section;
      }),
    };
  }

  return page;
}
