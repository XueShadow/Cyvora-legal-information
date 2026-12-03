export type FaqItem = {
  category: string;
  question: string;
  answer: string;
  links?: { label: string; href: string }[];
};

export const faqItems: FaqItem[] = [
  {
    category: "General",
    question: "What is Cyvora?",
    answer:
      "Cyvora is an Android security app project for reviewing suspicious message text and URLs. Its results are informational and can be wrong.",
    links: [{ label: "Application overview", href: "/application" }],
  },
  {
    category: "Availability",
    question: "Where can I download Cyvora?",
    answer:
      "No stable public APK release was verified during this site audit. The local debug APK is not a public release and is not offered for download.",
    links: [{ label: "Download status", href: "/download" }],
  },
  {
    category: "Account",
    question: "Why is sign-up unavailable?",
    answer:
      "The Android app keeps sign-up disabled until reviewed Terms and Privacy pages are published at HTTPS URLs and their version identifiers are configured. The current policy pages are drafts.",
    links: [{ label: "Legal Center", href: "/legal" }],
  },
  {
    category: "Installation",
    question: "What Android version is required?",
    answer:
      "The project sets Android API 26 (Android 8.0) as its minimum and targets API 36. Device-specific compatibility has not been certified.",
    links: [{ label: "Compatibility", href: "/compatibility" }],
  },
  {
    category: "Quick Scan",
    question: "What can I scan in the Android app?",
    answer:
      "The current Android scanner accepts message text or a URL. The backend has a screenshot action, but the current Android screen does not provide screenshot scanning.",
    links: [{ label: "Quick Scan guide", href: "/features/quick-scan" }],
  },
  {
    category: "Privacy",
    question: "Does Cyvora send scan information to AI providers?",
    answer:
      "Optional AI analysis is a separate choice and defaults off in the Android Quick Scan screen. Whether an AI provider is called depends on server-side configuration. URL scans request reputation checks; the live provider configuration has not been verified.",
    links: [{ label: "Third-party services draft", href: "/legal/third-party-services" }],
  },
  {
    category: "Results",
    question: "Does a safe result prove a link is safe?",
    answer:
      "No. Analysis can be incomplete, stale, or incorrect. Verify important requests through an official app, known website, or trusted contact method.",
    links: [{ label: "Security disclaimer", href: "/legal/security-disclaimer" }],
  },
  {
    category: "Full Scan",
    question: "Why is a full scan still pending?",
    answer:
      "Full Scan depends on a hosted background worker and backend functions. That complete hosted flow has not been verified, so job completion cannot be promised.",
    links: [{ label: "Full Scan details", href: "/features/full-scan" }],
  },
  {
    category: "Family",
    question: "Does Cyvora send family invitations by email?",
    answer:
      "No email delivery is configured in the inspected source. The backend returns an invitation code for the inviter to share securely.",
    links: [{ label: "Family features", href: "/features/family-protection" }],
  },
  {
    category: "Notifications",
    question: "Will Cyvora send push notifications?",
    answer:
      "Push enrollment and FCM delivery are not enabled in the current Android client. The app does include an in-app alerts screen.",
    links: [{ label: "Security Alerts", href: "/features/security-alerts" }],
  },
  {
    category: "Privacy",
    question: "How long is scan history kept?",
    answer:
      "The backend source supports 30-, 60-, or 90-day scan-history retention, with 90 days as the default. The deployed scheduled cleanup and retention of other data have not been verified.",
    links: [{ label: "Data Retention draft", href: "/legal/data-retention" }],
  },
  {
    category: "Privacy",
    question: "Does uninstalling the app delete my account?",
    answer:
      "No. Uninstalling removes the local app but does not itself request deletion of a server account. The backend has deletion workflows, but the Android app does not expose a complete self-service deletion flow and completion is not immediate.",
    links: [{ label: "Data Deletion draft", href: "/legal/data-deletion" }],
  },
  {
    category: "Feedback",
    question: "Can I submit feedback or a bug report?",
    answer:
      "The Feedback Center validates bug reports and suggestions. Delivery is unavailable until the operator configures a mailbox, SMTP, and durable rate limiting. The form will show an error instead of claiming success while those services are missing.",
    links: [{ label: "Feedback Center", href: "/feedback" }],
  },
  {
    category: "Security",
    question: "How do I report a security vulnerability?",
    answer:
      "A dedicated private security contact has not been configured. Do not post sensitive vulnerability details in public issues or use the ordinary feedback form for production exploit details.",
    links: [{ label: "Security disclosure draft", href: "/legal/security-disclosure" }],
  },
];
