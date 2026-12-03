export type PageLink = {
  label: string;
  href: string;
  external?: boolean;
};

export type PageSection = {
  heading: string;
  body?: string[];
  bullets?: string[];
  links?: PageLink[];
  note?: string;
};

export type SitePage = {
  title: string;
  eyebrow: string;
  description: string;
  intro: string;
  status?: string;
  draft?: boolean;
  sections: PageSection[];
};

const page = (
  title: string,
  eyebrow: string,
  description: string,
  intro: string,
  sections: PageSection[],
  options: Pick<SitePage, "status" | "draft"> = {},
): SitePage => ({
  title,
  eyebrow,
  description,
  intro,
  sections,
  ...options,
});

export const sitePages: Record<string, SitePage> = {
  application: page(
    "Cyvora for Android",
    "Application",
    "A source-grounded overview of the Cyvora Android app and connected Supabase services.",
    "Cyvora is an Android security app for reviewing suspicious message text and URLs. This page separates what is present in the current client from backend capabilities and hosted behavior that have not been independently verified.",
    [
      {
        heading: "What the app does",
        body: [
          "The Android client provides account sign-in, a dashboard, Quick Scan for message text or URLs, queued Full Scan jobs, scan history, family-management screens, in-app security alerts, profile settings, and selected privacy preferences.",
          "Scan results are guidance, not a guarantee. A clean result cannot prove that a sender, message, or website is safe.",
        ],
      },
      {
        heading: "Android client and backend",
        body: [
          "The client is built with Kotlin, Jetpack Compose, Material 3, MVVM, Room, WorkManager, and Supabase client libraries. Supabase Auth, Postgres with Row Level Security, private Storage, and Edge Functions provide backend services.",
          "Optional AI and URL-reputation checks depend on server-side provider configuration. Hosted Auth, Storage, Edge Function, and worker behavior have not been verified from a production account.",
        ],
      },
      {
        heading: "Current limitations",
        bullets: [
          "Account creation remains disabled until reviewed policy pages are published and their HTTPS URLs and version identifiers are configured.",
          "The Android scanner currently accepts text and URLs; screenshot scanning is not exposed by its current screen.",
          "Full Scan is implemented in source, but the complete hosted worker flow has not been verified end to end.",
          "Push notification enrollment and delivery are not enabled in the Android app.",
          "No verified public APK release or production website domain is available yet.",
        ],
        links: [
          { label: "Technical specifications", href: "/specifications" },
          { label: "Security transparency", href: "/security" },
          { label: "Download status", href: "/download" },
        ],
      },
    ],
    { status: "Android · source and local debug build available" },
  ),
  features: page(
    "Features",
    "Product",
    "Explore Cyvora features documented from the Android and backend source.",
    "Cyvora focuses on user-reviewed analysis and account-level security tools. Each feature below includes its current implementation boundary and verification status.",
    [
      {
        heading: "Analyze suspicious content",
        body: [
          "Quick Scan and Full Scan accept message text or a URL in the Android client. Deterministic analysis runs on the existing backend; optional AI and URL reputation checks depend on explicit user selection and server configuration.",
        ],
        links: [
          { label: "Quick Scan", href: "/features/quick-scan" },
          { label: "Full Scan", href: "/features/full-scan" },
          { label: "Scam Intelligence", href: "/features/scam-intelligence" },
        ],
      },
      {
        heading: "Account and family tools",
        body: [
          "The app contains account, profile, family-management, and in-app alert screens. Hosted service availability, mail delivery, and all cross-account authorization behavior still require staging verification.",
        ],
        links: [
          { label: "Family Protection", href: "/features/family-protection" },
          { label: "Security Alerts", href: "/features/security-alerts" },
          { label: "Account Security", href: "/features/account-security" },
        ],
      },
    ],
    { status: "Capabilities are source-verified; hosted availability varies" },
  ),
  "how-it-works": page(
    "How Cyvora works",
    "Product",
    "See how a user-submitted scan travels through the Cyvora Android app and backend.",
    "Cyvora analyzes only content a user submits through an available scan flow. The Android app currently presents message text and URL inputs; it does not silently inspect notifications or background communications.",
    [
      {
        heading: "Quick Scan",
        bullets: [
          "Choose message text or a URL and submit it from the Android scanner.",
          "The app sends an authenticated request to the scam-intelligence Edge Function.",
          "The backend runs rules and available intelligence checks; optional AI is off by default, while URL reputation is requested for URL scans.",
          "The app displays the returned classification, explanation, indicators, and recommendations when provided.",
        ],
        links: [{ label: "Quick Scan details", href: "/features/quick-scan" }],
      },
      {
        heading: "Full Scan",
        bullets: [
          "The app queues a request through the cyvora-api function.",
          "The server validates the signed-in user and creates a bounded background job.",
          "WorkManager polls the job status and stores local job status metadata.",
          "A background worker and scam-intelligence function process the job and persist a result.",
        ],
        note: "The complete hosted worker-to-result flow has not been verified end to end. Availability depends on deployed functions and a healthy worker.",
        links: [{ label: "Full Scan details", href: "/features/full-scan" }],
      },
      {
        heading: "Use results carefully",
        body: [
          "Analysis can be incomplete or wrong. Verify urgent requests through a trusted channel, and do not enter passwords, one-time codes, payment details, or other secrets into a scan.",
        ],
        links: [{ label: "Security disclaimer", href: "/legal/security-disclaimer" }],
      },
    ],
  ),
  security: page(
    "Security transparency",
    "Trust and safety",
    "A practical account of Cyvora security controls and what remains unverified.",
    "Cyvora is a defensive tool, not a guarantee against scams or attacks. The controls below are separated by evidence level so source code and local tests are not confused with production verification.",
    [
      {
        heading: "Implemented in source",
        bullets: [
          "Supabase Auth sessions and MFA challenge flows in the Android client.",
          "Server-side Edge Function identity checks and role-specific authorization paths.",
          "Postgres Row Level Security and narrow service-only RPC grants in migrations.",
          "Private Storage patterns for avatars and other sensitive objects.",
          "Android session material stored using app-private encryption backed by Android Keystore.",
          "Backend request bounds, action-specific limits, and optional AI/provider request controls.",
        ],
      },
      {
        heading: "Locally tested",
        body: [
          "The repository's backend test report records a local replay of 39 migrations, 172 pgTAP assertions, 129 Supabase Node tests, and 30 Laravel tests. These results cover local code and an isolated database, not the hosted project.",
        ],
        links: [
          {
            label: "Backend test evidence",
            href: "https://github.com/XueShadow/Cyvora/blob/main/docs/CYVORA_BACKEND_TEST_RESULTS.md",
            external: true,
          },
        ],
      },
      {
        heading: "Not production-verified",
        bullets: [
          "Hosted Supabase migration state, effective grants, Auth settings, MFA enforcement, and Storage access.",
          "Worker health and the full queued-scan path.",
          "Configured AI/reputation providers, billing controls, regions, and provider retention terms.",
          "Physical-device, OEM, Android lifecycle, and release-signing behavior.",
        ],
        note: "No security certification or independent production penetration test was verified. No software can prevent every scam or attack.",
        links: [
          { label: "Private security report form", href: "/security/report" },
          { label: "Security disclosure draft", href: "/legal/security-disclosure" },
        ],
      },
    ],
  ),
  permissions: page(
    "Android permissions",
    "Transparency",
    "Plain-language descriptions of permissions found in the inspected Cyvora APK.",
    "The inspected local debug APK declares network and background-work permissions. It does not declare camera, microphone, contacts, location, SMS, call-log, photo-library, or notification-listener access.",
    [
      {
        heading: "Declared platform permissions",
        bullets: [
          "android.permission.INTERNET — required to authenticate and call Cyvora's backend.",
          "android.permission.ACCESS_NETWORK_STATE — lets networking/background work check whether connectivity is available.",
          "android.permission.WAKE_LOCK — allows scheduled background work to keep a short operation active while it runs.",
          "android.permission.RECEIVE_BOOT_COMPLETED — allows WorkManager to restore eligible scheduled work after device restart.",
          "android.permission.FOREGROUND_SERVICE — declared by the merged WorkManager/library manifest for foreground work support; the app's current flows do not ask for a user-granted runtime permission.",
          "com.cyvora.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION — app-scoped signature permission used for internal receiver protection, not a personal-data permission requested from the user.",
        ],
        note: "The list was obtained from the merged local debug APK. Release artifacts can differ and must be inspected before distribution.",
      },
      {
        heading: "Runtime permissions",
        body: [
          "The inspected app does not request runtime access to camera, microphone, contacts, location, SMS, call logs, or notifications. Android's normal installation and security prompts still apply.",
          "Review the permission list for the exact APK you install, and revoke permissions or uninstall the app through Android settings if needed.",
        ],
        links: [
          { label: "Application specifications", href: "/specifications" },
          { label: "Installation guidance", href: "/installation" },
        ],
      },
    ],
    { status: "Inspected from local debug APK · release parity not verified" },
  ),
  compatibility: page(
    "Compatibility",
    "Android",
    "Android API and CPU architecture information from the local Cyvora debug build.",
    "The current Gradle configuration targets Android 14 (API 36), with Android 8.0 (API 26) as its minimum. Compatibility on specific devices and OEM builds has not been certified.",
    [
      {
        heading: "Android requirements",
        bullets: [
          "Minimum Android API: 26 (Android 8.0 Oreo).",
          "Target Android API: 36.",
          "The project compiles against API 37; this is not the same as the target API.",
          "Internet access is required for account and scan features.",
        ],
      },
      {
        heading: "CPU architectures",
        body: [
          "The inspected local debug APK contains native libraries for arm64-v8a, armeabi-v7a, x86, and x86_64. This is evidence for that debug artifact only, not a published release guarantee.",
        ],
      },
      {
        heading: "Device testing",
        body: [
          "An emulator launch was observed, but physical-device, manufacturer-specific battery/background behavior, and a production-signed release have not been verified.",
        ],
      },
    ],
  ),
  specifications: page(
    "Technical specifications",
    "Android",
    "Technical values extracted from the current Android project and local debug APK.",
    "The values below describe the current local Android project configuration. They are not verified release metadata.",
    [
      {
        heading: "Application",
        bullets: [
          "Name: Cyvora.",
          "Package identifier: com.cyvora.app.",
          "Configured project version: 1.0.0; version code 1.",
          "Framework: Kotlin, Jetpack Compose, Material 3, MVVM, and Clean Architecture.",
          "Minimum SDK 26; target SDK 36; compile SDK 37.",
          "Inspected local debug APK includes arm64-v8a, armeabi-v7a, x86, and x86_64 native libraries.",
        ],
        note: "Version and ABI values come from the local debug build. No matching stable release artifact was verified.",
      },
      {
        heading: "Backend and network",
        bullets: [
          "Supabase Auth, Postgres/PostgREST with RLS, private Storage, and Edge Functions are used in source.",
          "The app requires an internet connection for backend-dependent features.",
          "A separate Node worker processes Full Scan jobs in the backend architecture.",
        ],
        links: [
          { label: "Permission directory", href: "/permissions" },
          { label: "Architecture overview", href: "/application" },
        ],
      },
      {
        heading: "Unverified release metadata",
        body: [
          "No public APK file size, release checksum, production signing-certificate fingerprint, or stable release date is displayed because none was verified from an official release asset.",
        ],
        links: [{ label: "Release availability", href: "/download" }],
      },
    ],
  ),
  screenshots: page(
    "Screenshots",
    "Product",
    "Verified Cyvora Android screenshots and product imagery.",
    "No verified application screenshots or production-approved product images were found in the repository. This page avoids substituting mock screens or fabricated screenshots.",
    [
      {
        heading: "Screenshots not yet available",
        body: [
          "Screenshots will be published after captures are reviewed against a real, current app build and checked for account details, scan content, and other private information.",
        ],
        links: [
          { label: "Explore documented features", href: "/features" },
          { label: "Technical specifications", href: "/specifications" },
        ],
      },
    ],
    { status: "No verified screenshots available" },
  ),
  "known-issues": page(
    "Known issues and availability",
    "Status",
    "Confirmed limitations and release verification gaps for Cyvora.",
    "This site does not have a verified public issue tracker snapshot. The following items are confirmed release or verification limitations, not a claim that the app has no other defects.",
    [
      {
        heading: "Known availability and verification limits",
        bullets: [
          "No stable public APK release asset was verified. The GitHub Releases API returned HTTP 403 during the repository audit.",
          "Account registration remains blocked until final legal policy pages are approved, hosted over HTTPS, and configured with version identifiers.",
          "The complete hosted Full Scan worker path has not been tested end to end.",
          "Push notification enrollment and delivery are not enabled in the Android client.",
          "No verified production domain, production signing certificate, or release checksum is available.",
        ],
      },
      {
        heading: "Report a non-sensitive issue",
        body: [
          "Use the feedback form for general suggestions and bugs when its secure delivery configuration is available. Do not include passwords, one-time codes, private messages, or confidential screenshots.",
        ],
        links: [
          { label: "Feedback Center", href: "/feedback" },
          { label: "Troubleshooting", href: "/troubleshooting" },
        ],
      },
    ],
  ),
  installation: page(
    "Installation",
    "Getting started",
    "Install Cyvora only from a release whose source and APK asset can be verified.",
    "There is no verified stable APK asset available on this site today. When a stable release is published, use the official release page and verify its available metadata before installing.",
    [
      {
        heading: "Before a release is available",
        body: [
          "Do not install an APK copied from an unverified mirror, message, or file share. The current local debug APK is not a public release and is not offered here.",
        ],
        links: [{ label: "Check download status", href: "/download" }],
      },
      {
        heading: "For a future verified release",
        bullets: [
          "Open the official Cyvora download page and follow its link to the matching GitHub release asset.",
          "Compare the file name, version, package identifier, and any independently verified checksum shown for that release.",
          "Open the downloaded APK and review Android's installation prompt and requested permissions.",
          "Keep Google Play Protect enabled and cancel installation if Android or your device warns that the file is unsafe.",
          "After installation, open the app and review the privacy policy and permissions.",
        ],
        note: "A hash or signing certificate will be displayed only after it has been verified against the actual release artifact.",
      },
    ],
    { status: "Stable APK not verified" },
  ),
  updates: page(
    "Updates",
    "Release information",
    "Learn how to check for verified Cyvora Android updates.",
    "Cyvora does not currently have a verified stable APK release listed by this website. Do not treat the local debug build as an update channel.",
    [
      {
        heading: "Check official release information",
        body: [
          "When GitHub release metadata is available, this page and the release center will show published releases and valid APK assets. Drafts and prereleases are not used as the stable download.",
        ],
        links: [
          { label: "Release history", href: "/releases" },
          { label: "Official GitHub Releases", href: "https://github.com/XueShadow/Cyvora/releases", external: true },
        ],
      },
      {
        heading: "Avoid modified APKs",
        body: [
          "Only install an APK linked from an official published release. A release that has no verifiable asset or metadata will remain unavailable rather than falling back to an unverified file.",
        ],
      },
    ],
  ),
  troubleshooting: page(
    "Troubleshooting",
    "Help",
    "Resolve common Android installation, account, scan, and network problems.",
    "These steps are based on the current client and backend source. Hosted availability and provider behavior have not been independently verified.",
    [
      {
        heading: "Installation and updates",
        body: [
          "No verified stable APK is currently listed. Do not install the debug build or an APK from an unofficial mirror. If Android blocks an installation, leave Play Protect enabled and verify the release source.",
        ],
        links: [{ label: "Download status", href: "/download" }],
      },
      {
        heading: "Sign-up and login",
        body: [
          "Sign-up remains disabled until the final Terms and Privacy pages are hosted and their HTTPS URLs and policy versions are configured. Login requires a valid Supabase account. Hosted email delivery and callback settings are not verified.",
        ],
        links: [{ label: "Account Security", href: "/features/account-security" }],
      },
      {
        heading: "Scan and network errors",
        body: [
          "Check internet access and try again. A scan may fail when the backend, worker, rate limit, or optional provider is unavailable. Full Scan requires the deployed background worker; a local source build does not verify its production availability.",
        ],
        links: [
          { label: "Quick Scan guide", href: "/features/quick-scan" },
          { label: "Full Scan guide", href: "/features/full-scan" },
        ],
      },
      {
        heading: "Need help?",
        body: [
          "Do not send passwords, one-time codes, scan content, or security tokens in a support request. The public support mailbox is not yet configured.",
        ],
        links: [{ label: "Support Center", href: "/support" }],
      },
    ],
  ),
  support: page(
    "Support Center",
    "Help",
    "Find Cyvora help, troubleshooting guidance, and safe ways to share feedback.",
    "Self-service documentation is available below. A dedicated support email and response-time policy have not been confirmed.",
    [
      {
        heading: "Start here",
        links: [
          { label: "Installation guide", href: "/installation" },
          { label: "Troubleshooting", href: "/troubleshooting" },
          { label: "Frequently asked questions", href: "/faq" },
          { label: "Documentation Center", href: "/documentation" },
        ],
      },
      {
        heading: "Contact and feedback",
        body: [
          "The privacy contact supplied for policy requests is jimonsales71@gmail.com. It has not been confirmed as a general support mailbox. The secure feedback delivery service is not configured in this environment.",
        ],
        links: [
          { label: "Contact information", href: "/contact" },
          { label: "Feedback Center", href: "/feedback" },
        ],
        note: "Do not email passwords, OTPs, authentication tokens, private messages, or confidential screenshots.",
      },
    ],
    { status: "Support mailbox not configured" },
  ),
  contact: page(
    "Contact Cyvora",
    "Contact",
    "Verified Cyvora contact channels and current support availability.",
    "Cyvora is an individual developer project. The only contact address supplied for public use is the proposed privacy-request address below; a separate support or security contact has not been confirmed.",
    [
      {
        heading: "Privacy requests",
        body: [
          "Proposed privacy contact: jimonsales71@gmail.com. Confirm that this address is monitored for privacy requests before publishing this website.",
        ],
        links: [{ label: "Privacy Policy draft", href: "/legal/privacy-policy" }],
      },
      {
        heading: "Support and security reports",
        body: [
          "A dedicated support mailbox and security-disclosure address are not configured. Do not publish sensitive vulnerability details in public issues or send credentials, OTPs, or private scan content.",
        ],
        links: [
          { label: "Support Center", href: "/support" },
          { label: "Security Disclosure Policy", href: "/legal/security-disclosure" },
        ],
      },
      {
        heading: "Project repository",
        links: [{ label: "XueShadow/Cyvora on GitHub", href: "https://github.com/XueShadow/Cyvora", external: true }],
      },
    ],
  ),
  about: page(
    "About Cyvora",
    "About",
    "The mission and current development status of the Cyvora Android security app.",
    "Cyvora is an independently developed Android app project focused on helping users review suspicious messages and URLs with clear, cautious analysis.",
    [
      {
        heading: "Product goal",
        body: [
          "The goal is to make common digital threat signals easier to review while keeping users in control of what they submit. Cyvora does not promise to catch every scam or replace independent verification.",
        ],
      },
      {
        heading: "Development status",
        body: [
          "The repository contains a native Android client and a Supabase backend. The website, public release process, hosted production behavior, and final legal policies are still being prepared.",
        ],
        links: [
          { label: "Application overview", href: "/application" },
          { label: "Technical specifications", href: "/specifications" },
          { label: "Project repository", href: "https://github.com/XueShadow/Cyvora", external: true },
        ],
      },
    ],
  ),
  developer: page(
    "Developer",
    "About",
    "Verified information about the Cyvora project operator.",
    "The project operator identified Cyvora as an individual developer project based in the Philippines. A legal name, registered address, company status, and professional credentials have not been provided.",
    [
      {
        heading: "Project information",
        body: [
          "Cyvora source and development history are available in the linked repository. This page intentionally does not invent a founder biography, company registration, team, or security certification.",
        ],
        links: [
          { label: "GitHub repository", href: "https://github.com/XueShadow/Cyvora", external: true },
          { label: "Contact details", href: "/contact" },
        ],
      },
    ],
  ),
  "features/quick-scan": page(
    "Quick Scan",
    "Feature guide",
    "Review message text or a URL using Cyvora's current scan flow.",
    "Quick Scan lets a signed-in Android user submit message text or a URL to the scam-intelligence backend and review the returned assessment.",
    [
      {
        heading: "How it works",
        bullets: [
          "Choose Message or URL in the Android scanner and submit content you are authorized to share.",
          "The backend runs deterministic rules and available local/community intelligence checks.",
          "For URLs, the current client requests URL-reputation checks. Optional AI analysis is a separate choice and defaults off in the UI.",
          "Results may include a classification, risk level, confidence, indicators, explanation, and recommended actions.",
        ],
      },
      {
        heading: "Benefits and user instructions",
        body: [
          "Use results to identify questions for further verification. Open official sites by typing a known address or using an official app rather than following an unexpected message link.",
        ],
        links: [
          { label: "How results work", href: "/features/scam-intelligence" },
          { label: "Security disclaimer", href: "/legal/security-disclaimer" },
        ],
      },
      {
        heading: "Security and limitations",
        bullets: [
          "Do not submit passwords, one-time codes, payment data, private conversations, or content you do not have permission to share.",
          "Optional AI and reputation provider availability depends on server configuration and may involve third-party processing.",
          "Results can be false positives, false negatives, incomplete, or unavailable.",
          "The Android client currently offers text and URL input, not screenshot upload.",
        ],
        note: "Hosted provider configuration and real-world detection accuracy are not verified.",
      },
      {
        heading: "Related guidance",
        links: [
          { label: "Permissions", href: "/permissions" },
          { label: "Troubleshooting", href: "/troubleshooting" },
          { label: "Frequently asked questions", href: "/faq" },
        ],
      },
    ],
    { status: "Implemented in source · hosted behavior not verified" },
  ),
  "features/full-scan": page(
    "Full Scan",
    "Feature guide",
    "Understand Cyvora's queued background scan flow and its verification limits.",
    "Full Scan queues a request, tracks its job status with Android WorkManager, and retrieves the result when backend processing completes.",
    [
      {
        heading: "How it works",
        bullets: [
          "The signed-in user submits message text or a URL.",
          "The API validates the user and creates a bounded asynchronous job.",
          "A worker processes the job and persists the analysis result.",
          "The app polls job status, stores local job metadata, and supports cancellation while a job is still pending.",
        ],
      },
      {
        heading: "What is different",
        body: [
          "Quick Scan waits for an immediate response. Full Scan is queued and can be tracked later; it does not promise deeper or more accurate analysis.",
        ],
      },
      {
        heading: "Limitations",
        bullets: [
          "Hosted worker health and worker-to-function execution have not been verified end to end.",
          "A queued job can remain unavailable if the service or worker is offline.",
          "The local job database stores status metadata, not a substitute for the authoritative server result.",
        ],
        links: [
          { label: "Troubleshooting", href: "/troubleshooting" },
          { label: "Security disclaimer", href: "/legal/security-disclaimer" },
        ],
      },
      {
        heading: "Related documentation",
        links: [
          { label: "How it works", href: "/how-it-works" },
          { label: "Scan history and retention", href: "/legal/data-retention" },
          { label: "FAQ", href: "/faq" },
        ],
      },
    ],
    { status: "Implemented in source · end-to-end hosted verification pending" },
  ),
  "features/scam-intelligence": page(
    "Scam Intelligence",
    "Feature guide",
    "Learn what the current Cyvora analysis pipeline checks and what its results mean.",
    "The backend combines deterministic patterns with available local and community intelligence. Optional external URL reputation and AI checks depend on explicit request options and server-side configuration.",
    [
      {
        heading: "Analysis inputs and sources",
        body: [
          "The Android client currently submits message text or URLs. The backend source also defines a screenshot action, but the current Android scanner does not expose it.",
          "Source modules include content patterns, URL structure, network/TLS checks, local indicators, reviewed community reports, and optional external reputation/AI providers. The live provider order and credentials were not inspected.",
        ],
      },
      {
        heading: "Interpret results",
        body: [
          "A classification is an assessment, not certainty. Signals can be missing or stale, and the synthetic test corpus is not a real-world precision or recall measurement.",
        ],
        links: [{ label: "Security disclaimer", href: "/legal/security-disclaimer" }],
      },
      {
        heading: "Security and privacy",
        bullets: [
          "Only submit content you are authorized to share.",
          "Optional third-party processing may occur when AI or URL reputation features are enabled.",
          "Do not paste secrets, OTPs, or private personal information.",
          "Hosted RLS and provider behavior require staging verification.",
        ],
      },
      {
        heading: "Related documentation",
        links: [
          { label: "Quick Scan", href: "/features/quick-scan" },
          { label: "Data handling", href: "/legal/privacy-policy" },
          { label: "FAQ", href: "/faq" },
        ],
      },
    ],
    { status: "Backend source implemented · providers and production not verified" },
  ),
  "features/family-protection": page(
    "Family features",
    "Feature guide",
    "Understand Cyvora's family management, manual invitations, and consent boundaries.",
    "The Android app includes family creation, member display, invitation, acceptance, revocation, and removal flows in source. It should not be described as continuous device monitoring or a complete parental-control service.",
    [
      {
        heading: "How it works",
        bullets: [
          "A signed-in user can create a family and invite another email address with an available role.",
          "The backend returns an invitation code; invitation email delivery is not configured, so the inviter must share the code securely.",
          "Invitation codes expire after seven days and are stored hashed in the backend source.",
          "Owners and guardians have different permissions; only an owner can assign the guardian role.",
        ],
      },
      {
        heading: "Consent and privacy",
        body: [
          "Family sharing depends on explicit consent and feature settings. Membership alone does not grant unrestricted access to private scan content. Consent withdrawal is available in backend source and can disable related controls.",
        ],
      },
      {
        heading: "Limitations",
        bullets: [
          "Invitation email is not sent by the current backend.",
          "Hosted cross-family authorization and consent behavior have not been verified.",
          "No continuous notification monitoring or automatic message collection is enabled in the current Android app.",
          "Minimum age and guardian-consent rules need legal review before public registration.",
        ],
        links: [
          { label: "Children and family privacy draft", href: "/legal/children-and-family-privacy" },
          { label: "Troubleshooting", href: "/troubleshooting" },
          { label: "FAQ", href: "/faq" },
        ],
      },
    ],
    { status: "Implemented in source · hosted boundaries not verified" },
  ),
  "features/security-alerts": page(
    "Security Alerts",
    "Feature guide",
    "Review in-app alerts returned by the Cyvora backend.",
    "The Android app contains an in-app alerts list and a mark-as-read action. Alert generation, production delivery, and push notifications are separate matters.",
    [
      {
        heading: "How it works",
        body: [
          "The client loads alert data through the dashboard action and can mark an individual alert as read. What alert types are created depends on backend data and configuration.",
        ],
      },
      {
        heading: "Notifications",
        body: [
          "The current Android app does not enroll for push notifications. The Settings screen explicitly states that FCM delivery is not configured or verified.",
        ],
      },
      {
        heading: "Security and limitations",
        body: [
          "Alerts are not a real-time guarantee. Check important account activity through a trusted channel and keep account recovery details current.",
        ],
        links: [
          { label: "Permissions", href: "/permissions" },
          { label: "Account Security", href: "/features/account-security" },
          { label: "FAQ", href: "/faq" },
        ],
      },
    ],
    { status: "In-app UI implemented · push delivery unavailable" },
  ),
  "features/account-security": page(
    "Account Security",
    "Feature guide",
    "Review Cyvora authentication, MFA, recovery, and signup availability.",
    "The Android app uses Supabase Auth for email/password sign-in, signup, session restore, recovery, and PKCE callback handling. Live project configuration and account flows have not been tested.",
    [
      {
        heading: "Authentication",
        bullets: [
          "Email/password sign-in and account creation are implemented in source.",
          "Sign-up is intentionally disabled until reviewed policy HTTPS URLs and version identifiers are configured.",
          "Email verification and recovery use the cyvora://auth-callback application link.",
          "The app can challenge users who already have a verified MFA factor.",
        ],
      },
      {
        heading: "Session and profile security",
        body: [
          "The Android app stores session material using app-private encryption backed by Android Keystore. Supabase remains responsible for authentication tokens and server-side authorization.",
          "The client does not make its own role checks an authorization boundary; server and database policies must enforce access.",
        ],
      },
      {
        heading: "Limits and recovery",
        body: [
          "Supabase redirect allow-lists, email templates, delivery, password policy, MFA enrollment, and hosted RLS behavior require staging verification. Account deletion is not an immediate self-service action in the current screens.",
        ],
        links: [
          { label: "Privacy and legal status", href: "/legal" },
          { label: "Troubleshooting", href: "/troubleshooting" },
          { label: "FAQ", href: "/faq" },
        ],
      },
    ],
    { status: "Source implemented · hosted authentication not verified" },
  ),
  legal: page(
    "Legal Center",
    "Legal and privacy",
    "Draft Cyvora policies and official Philippine privacy-law references.",
    "Every Cyvora legal document on this site is a draft for review. Draft policy versions must not be used to record signup consent, and these pages do not establish legal compliance.",
    [
      {
        heading: "Policies",
        links: [
          { label: "Privacy Policy", href: "/legal/privacy-policy" },
          { label: "Terms of Service", href: "/legal/terms-of-service" },
          { label: "End User License Agreement", href: "/legal/eula" },
          { label: "Security Disclaimer", href: "/legal/security-disclaimer" },
          { label: "Cookie Policy", href: "/legal/cookie-policy" },
          { label: "Acceptable Use", href: "/legal/acceptable-use" },
          { label: "Data Retention", href: "/legal/data-retention" },
          { label: "Data Deletion", href: "/legal/data-deletion" },
          { label: "Third-Party Services", href: "/legal/third-party-services" },
          { label: "Children and Family Privacy", href: "/legal/children-and-family-privacy" },
          { label: "Security Disclosure", href: "/legal/security-disclosure" },
        ],
      },
      {
        heading: "Official and reference sources for review",
        body: [
          "These sources are provided for qualified review of the draft, not as a claim that Cyvora complies with every law or that every law applies to the service.",
        ],
        links: [
          { label: "National Privacy Commission: Data Privacy Act and IRR", href: "https://privacy.gov.ph/the-data-privacy-act-and-its-irr/", external: true },
          { label: "NPC: Implementing Rules and Regulations of RA 10173", href: "https://privacy.gov.ph/implementing-rules-regulations-data-privacy-act-2012/", external: true },
          { label: "NPC: Rights of Data Subjects", href: "https://privacy.gov.ph/data-subject-rights/", external: true },
          { label: "RA 10175, Cybercrime Prevention Act (Lawphil text)", href: "https://lawphil.net/statutes/repacts/ra2012/ra_10175_2012.html", external: true },
          { label: "RA 7394, Consumer Act (Lawphil text)", href: "https://lawphil.net/statutes/repacts/ra1992/ra_7394_1992.html", external: true },
          { label: "NPC: Digital-platform oversight and children's privacy", href: "https://privacy.gov.ph/statement-of-the-national-privacy-commission-on-intensified-oversight-of-digital-platforms-to-protect-childrens-privacy/", external: true },
        ],
        note: "The Official Gazette was inaccessible to the research tool during this audit. Lawphil links are reference reproductions; verify official promulgated text and current applicability with Philippine counsel.",
      },
    ],
    { draft: true, status: "Draft documents · legal review required" },
  ),
  "legal/privacy-policy": page(
    "Privacy Policy",
    "Draft legal policy",
    "Draft disclosure of Cyvora Android and backend personal-data handling.",
    "This draft is based on repository source, not a live production configuration. The operator, hosting region, active providers, lawful bases, and response procedures must be confirmed before publication.",
    [
      {
        heading: "Information handled",
        bullets: [
          "Account identifiers and profile names managed through Supabase Auth and profile records.",
          "Avatar images if users upload one.",
          "Message text or URLs users submit, extracted indicators, analysis findings, and timestamps.",
          "Family membership, invitation, consent, and sharing-preference data.",
          "Scan job status, policy-consent version records, security/account metadata, and pending export/deletion requests.",
        ],
      },
      {
        heading: "Purposes and service providers",
        body: [
          "Information is used for account authentication, scan analysis and results, user settings, family features, abuse prevention, security, and requested support/privacy operations.",
          "Supabase provides the configured authentication and backend platform. Optional AI and URL-reputation providers may receive relevant scan content when those checks are selected and configured. The deployed provider list, region, contract, retention, and transfer safeguards have not been verified.",
        ],
      },
      {
        heading: "Storage, sharing, and retention",
        body: [
          "The Android client stores session material in encrypted app-private storage backed by Android Keystore and local scan-job metadata. Backend data is stored in Supabase; access is designed around authenticated users, Row Level Security, and private storage.",
          "Scan history supports 30-, 60-, or 90-day settings, with a 90-day default in the migration source. Other record and backup retention periods and deployed cleanup jobs remain to be confirmed.",
          "Family members can see selected information only where supported by feature settings and consent; family membership is not unrestricted access to private scan content.",
        ],
      },
      {
        heading: "Choices and rights",
        body: [
          "The backend has request paths for export and deletion, but a request is pending until it is processed; the Android UI does not currently expose a complete self-service deletion workflow. Response timing, exceptions, backups, and completion must be confirmed.",
          "For information about rights under Philippine privacy law, consult the National Privacy Commission's official guidance. This draft does not claim legal compliance.",
        ],
        links: [
          { label: "NPC: Rights of Data Subjects", href: "https://privacy.gov.ph/data-subject-rights/", external: true },
          { label: "Feedback privacy notice", href: "/feedback/privacy" },
          { label: "Data deletion details", href: "/legal/data-deletion" },
        ],
      },
      {
        heading: "Open publication items",
        bullets: [
          "Confirm legal operator name/address, public privacy contact, lawful bases, and the data-controller/processor roles.",
          "Verify Supabase region, deployed provider list, international processing, and provider retention.",
          "Confirm retention for account, family, security, consent, email, and backup data.",
          "Define the privacy request, breach notification, children's privacy, and complaint workflows.",
          "Obtain qualified Philippine legal review and publish a final version at the chosen HTTPS domain.",
        ],
        note: "Draft version: draft-2026-12-04. Do not configure this version as signup consent.",
      },
    ],
    { draft: true, status: "draft-2026-12-04 · not approved" },
  ),
  "legal/terms-of-service": page(
    "Terms of Service",
    "Draft legal policy",
    "Draft terms for using Cyvora's Android application and connected services.",
    "These terms are a working draft for an individual developer project in the Philippines. Operator identity, eligibility rules, consumer terms, and enforceable warranty/liability wording require qualified review.",
    [
      {
        heading: "Use and account responsibility",
        body: [
          "Use Cyvora only as permitted by applicable law and only submit content you are authorized to share. Protect your account credentials and do not misuse the service, bypass access controls, or interfere with systems.",
          "Minimum account age and guardian-consent rules have not been finalized. Registration remains disabled until final legal documents are reviewed and published.",
        ],
      },
      {
        heading: "Analysis limitations",
        body: [
          "Scan results are informational, probabilistic, and may be incomplete, late, or wrong. A safe/low-risk result is not proof of safety. Verify important requests through an independent trusted channel; Cyvora is not emergency, financial, legal, or professional cybersecurity advice.",
        ],
      },
      {
        heading: "Content and third-party services",
        body: [
          "The Service needs to process submitted scan content to provide the requested analysis. Optional AI and URL reputation checks can involve server-configured third parties. Final user-content license, service-improvement use, and provider terms require operator and legal review.",
        ],
        links: [{ label: "Third-party services disclosure", href: "/legal/third-party-services" }],
      },
      {
        heading: "Availability, termination, and legal terms",
        body: [
          "The service may change or become unavailable. Suspension grounds, notice, intellectual property license, dispute process, governing-law details, consumer rights, warranty disclaimers, and liability limits are not final in this draft.",
        ],
        note: "Draft version: draft-2026-12-04. No enforceable waiver or liability limitation is asserted here.",
      },
      {
        heading: "Contact",
        body: ["The proposed privacy-request address is jimonsales71@gmail.com. A general support address has not been confirmed."],
        links: [{ label: "Contact information", href: "/contact" }],
      },
    ],
    { draft: true, status: "draft-2026-12-04 · not approved" },
  ),
  "legal/eula": page(
    "End User License Agreement",
    "Draft legal policy",
    "Draft software license terms for the Cyvora Android application.",
    "No approved EULA or software license terms were found in the repository. This page is a disclosure of that gap, not a grant of rights or a legal instrument.",
    [
      {
        heading: "License status",
        body: [
          "The software license owner, scope of installation rights, redistribution rules, open-source notices, update rights, and termination provisions have not been confirmed. Do not assume a commercial or open-source license from this draft page.",
        ],
      },
      {
        heading: "Required review",
        bullets: [
          "Identify the rights holder and applicable software components.",
          "Review third-party open-source notices and Android distribution requirements.",
          "Have qualified counsel approve license, warranty, and applicable-law wording before publishing a final EULA.",
        ],
      },
    ],
    { draft: true, status: "Draft · license terms not approved" },
  ),
  "legal/security-disclaimer": page(
    "Security Disclaimer",
    "Draft legal policy",
    "Understand the limits of automated scam and threat analysis.",
    "Cyvora is intended as a defensive review aid. It cannot guarantee that all scams, phishing attempts, malicious links, or other digital threats will be detected or prevented.",
    [
      {
        heading: "False positives and false negatives",
        body: [
          "Signals can be stale, incomplete, ambiguous, or unavailable. A suspicious result may be wrong, and a low-risk or safe result may miss a threat.",
        ],
      },
      {
        heading: "Verify independently",
        body: [
          "Do not rely only on a scan result before sending money, sharing credentials, installing software, or responding to an urgent request. Use a trusted official website, app, or contact method that you already know.",
          "Do not submit passwords, one-time codes, financial details, or private information for analysis.",
        ],
      },
      {
        heading: "Not professional or emergency advice",
        body: [
          "Cyvora is not a substitute for professional cybersecurity, legal, financial, or emergency services. This draft does not waive rights or set enforceable liability limits.",
        ],
        links: [{ label: "Quick Scan guide", href: "/features/quick-scan" }],
      },
    ],
    { draft: true },
  ),
  "legal/cookie-policy": page(
    "Cookie Policy",
    "Draft legal policy",
    "Disclose cookies and tracking only after the actual website host is configured.",
    "The website source does not add an analytics or advertising SDK. The production host is not selected, so hosting-layer cookies, logs, and required storage have not been verified.",
    [
      {
        heading: "Current website source",
        body: [
          "No analytics or advertising cookies are intentionally implemented in the current website source. This statement does not cover cookies or logs that a future hosting provider, CDN, security service, or email flow may set.",
        ],
      },
      {
        heading: "Before publication",
        bullets: [
          "Inspect the deployed site in a clean browser and inventory cookies, local storage, and third-party requests.",
          "Document hosting/CDN security cookies and any consent requirements that apply.",
          "Update this draft if analytics, embedded media, or other tracking is added.",
        ],
      },
    ],
    { draft: true, status: "Draft · hosting behavior not verified" },
  ),
  "legal/acceptable-use": page(
    "Acceptable Use",
    "Draft legal policy",
    "Draft guidance for safe, lawful use of Cyvora analysis and account features.",
    "Use Cyvora for personal defensive review of content you are authorized to inspect. This policy is a draft and has not been approved as a contract.",
    [
      {
        heading: "Permitted use",
        bullets: [
          "Review suspicious message text or URLs you are entitled to share.",
          "Use account and family features with the permissions and consents that apply.",
          "Report suspected scam indicators through the supported, authenticated backend flow.",
        ],
      },
      {
        heading: "Do not",
        bullets: [
          "Submit passwords, OTPs, payment credentials, private messages, or personal documents.",
          "Use the Service to access systems without authorization, evade controls, distribute malware, harass people, or violate privacy or intellectual-property rights.",
          "Treat analysis results as a guarantee or rely on them as emergency advice.",
        ],
      },
      {
        heading: "Enforcement and review",
        body: [
          "The operator has not finalized moderation, suspension notice, appeal, or account termination procedures. Have these procedures reviewed before publishing final terms.",
        ],
        links: [{ label: "Terms of Service draft", href: "/legal/terms-of-service" }],
      },
    ],
    { draft: true },
  ),
  "legal/data-retention": page(
    "Data Retention",
    "Draft legal policy",
    "Repository-confirmed scan history settings and data-retention gaps.",
    "Retention statements below describe source configuration only. Hosted scheduled jobs and retention for most record categories have not been verified.",
    [
      {
        heading: "Scan history",
        body: [
          "The backend migration defines scan-history retention choices of 30, 60, or 90 days and sets 90 days as the default. Expired scan history is removed by a database function when the configured scheduler runs.",
        ],
      },
      {
        heading: "Other data",
        body: [
          "Exact retention for account records, consent events, family data, security/audit events, requests, provider logs, and backups is not established by the reviewed documentation. The production retention configuration must be inspected before final publication.",
        ],
      },
      {
        heading: "Feedback email",
        body: [
          "Website feedback is not stored in a Cyvora database. If SMTP delivery is configured, submitted content is sent to the configured mailbox and is then subject to the recipient mail provider's retention and deletion practices. Rate-limit records store a hashed network identifier in a separately configured service.",
        ],
      },
    ],
    { draft: true, status: "Draft · several retention periods unknown" },
  ),
  "legal/data-deletion": page(
    "Data Deletion",
    "Draft legal policy",
    "Explain what current export and account-deletion source paths do and do not guarantee.",
    "A backend request or source function is not evidence that deletion has completed in the hosted service. The current Android UI does not expose a complete self-service account deletion workflow.",
    [
      {
        heading: "Current source behavior",
        body: [
          "The cyvora-api source can create a pending data-deletion request. The scam-intelligence backend also contains an authenticated account-deletion action that attempts user-owned storage cleanup before deleting the Auth account.",
          "The Laravel admin panel provides an independently reviewed deletion workflow. These paths are separate and do not establish an immediate deletion timeline for every data store or backup.",
        ],
      },
      {
        heading: "How to request deletion",
        body: [
          "The operator must confirm which request channel is active in production, how identity is verified, who reviews requests, response timelines, legal/security exceptions, and the treatment of backups before this page is finalized.",
        ],
        note: "Do not assume that uninstalling the app deletes a server account or its data.",
      },
    ],
    { draft: true, status: "Draft · production workflow not verified" },
  ),
  "legal/third-party-services": page(
    "Third-Party Services",
    "Draft legal policy",
    "Identify actual Cyvora service providers and distinguish configured options from verified vendors.",
    "Supabase is present in the backend source. Optional AI and URL-reputation adapters are implemented, but deployed provider selection and external contracts were not inspected.",
    [
      {
        heading: "Backend services in source",
        bullets: [
          "Supabase Auth, Postgres/PostgREST, Storage, and Edge Functions.",
          "A Node background worker for queued tasks.",
          "Optional server-configured AI and URL-reputation providers; the provider list is not proof that any specific provider is enabled.",
        ],
      },
      {
        heading: "Website services",
        body: [
          "The website queries the GitHub Releases API for release metadata. Feedback email delivery and Upstash-based rate limiting are optional server-side integrations and fail closed until configured.",
          "The final hosting provider, CDN, SMTP provider, Redis service, and their data locations must be disclosed after deployment configuration is chosen.",
        ],
      },
      {
        heading: "Review before final notice",
        body: [
          "Confirm which providers are active, what data each receives, processing regions, retention, onward transfers, and whether provider terms permit the intended use.",
        ],
      },
    ],
    { draft: true, status: "Draft · live provider list unknown" },
  ),
  "legal/children-and-family-privacy": page(
    "Children and Family Privacy",
    "Draft legal policy",
    "Describe current family features without claiming age compliance or child-safety certification.",
    "The app has family-management and role/consent source flows, but minimum account age, guardian verification, children's consent process, and hosted access boundaries need review.",
    [
      {
        heading: "Family features",
        body: [
          "Family membership, roles, invitations, sharing settings, and consent records are represented in backend source. An invitation code is returned to the inviter; email delivery is not configured.",
          "Family membership does not automatically grant access to all private scans. Sharing is intended to depend on explicit settings and consent, but hosted enforcement has not been verified.",
        ],
      },
      {
        heading: "Children and guardians",
        body: [
          "The app's minimum age and guardian-consent requirements have not been defined. The service must not be represented as child-compliant, age-verified, or suitable for a particular age group until policy and technical controls are reviewed.",
        ],
      },
      {
        heading: "Official reference",
        links: [
          { label: "NPC guidance on data-subject rights", href: "https://privacy.gov.ph/data-subject-rights/", external: true },
          { label: "NPC statement on digital-platform oversight and children's privacy", href: "https://privacy.gov.ph/statement-of-the-national-privacy-commission-on-intensified-oversight-of-digital-platforms-to-protect-childrens-privacy/", external: true },
        ],
        note: "References are for qualified legal review and do not establish Cyvora compliance.",
      },
    ],
    { draft: true, status: "Draft · age and guardian rules not established" },
  ),
  "legal/security-disclosure": page(
    "Security Disclosure",
    "Security",
    "Responsible reporting guidance with no fabricated security contact or safe-harbor promise.",
    "A separate security-report form is available only when its private email destination is configured. This draft does not grant safe harbor or promise a response time.",
    [
      {
        heading: "Before reporting",
        body: [
          "Limit testing to systems you own or have explicit permission to assess. Do not access, modify, delete, or disclose other people's data; disrupt production; or attempt social engineering.",
          "Avoid testing live systems until an authorized scope and contact channel are published.",
        ],
      },
      {
        heading: "How to report",
        body: [
          "The private security report form sends submissions only to the separately configured SECURITY_REPORT_TO_EMAIL mailbox. This repository does not provide a public issue-creation flow or a web dashboard for vulnerability reports.",
          "The operator must restrict that mailbox to authorized security reviewers, require strong account protection, and confirm the channel is monitored before accepting sensitive reports. No response-time commitment is made.",
        ],
      },
      {
        heading: "Safe harbor",
        body: [
          "No safe-harbor authorization is granted by this draft. Do not assume testing is authorized because this policy exists.",
        ],
        links: [
          { label: "Private security report form", href: "/security/report" },
          { label: "General feedback", href: "/feedback" },
        ],
      },
    ],
    { draft: true, status: "Draft · private reporting channel not configured" },
  ),
  "feedback/privacy": page(
    "Feedback Privacy Notice",
    "Feedback Center",
    "Explain website feedback collection, email delivery, rate limiting, and attachment limits.",
    "Website feedback is validated and sent to a configured private mailbox. The website has no feedback database, status dashboard, or public submission list.",
    [
      {
        heading: "Information submitted",
        body: [
          "A submission may include category, subject, description (including security-report details on the separate private form), optional overall rating, optional app/Android/device details entered by you, and an optional reply email address. Device details are not read automatically.",
          "Screenshot and file attachments are not accepted. Do not include passwords, OTPs, private messages, authentication tokens, personal documents, or confidential screenshots.",
        ],
      },
      {
        heading: "Delivery and access",
        body: [
          "The server sends ordinary feedback to FEEDBACK_TO_EMAIL and security reports to the separate SECURITY_REPORT_TO_EMAIL destination. A random reference is included in the email and shown after the recipient mail server accepts the message. The website does not retain submission content or create a public list.",
          "The recipient mailbox and mail provider may retain messages under their own practices. The website does not control mailbox copies, provide status tracking, or delete messages from the recipient's mail system.",
        ],
      },
      {
        heading: "Rate limiting and choices",
        body: [
          "The endpoint uses a configured Upstash rate-limit store and stores a keyed hash of a client network identifier for abuse prevention. The raw address is not included in the rate-limit key. A trusted hosting proxy, its network headers, and hosting operational logs must be included in the final privacy review. A hidden honeypot field is also used as a basic spam control.",
          "The form is unavailable if delivery, origin, or rate-limit configuration is missing. A confirmation is shown only when the configured recipient mail server reports acceptance; this does not prove final inbox delivery or that staff reviewed the message.",
          "If a connection fails after the mail server accepted a message, retrying may result in a duplicate. The website has no durable idempotency or submission-status store.",
        ],
      },
      {
        heading: "Contact and deletion",
        body: [
          "The proposed privacy contact is jimonsales71@gmail.com; confirm the responsible operator and that this address is monitored before publication. Requests to remove information from the recipient's mailbox must be handled through the authorized mailbox and its provider.",
        ],
        links: [{ label: "Privacy Policy draft", href: "/legal/privacy-policy" }],
      },
    ],
    { draft: true, status: "Draft · recipient and host configuration required" },
  ),
};

export const staticRouteSlugs = Object.keys(sitePages).map((path) =>
  path.split("/"),
);

export const searchDocuments = Object.entries(sitePages).map(([path, item]) => ({
  path: `/${path}`,
  title: item.title,
  description: item.description,
  text: [
    item.intro,
    ...item.sections.flatMap((section) => [
      section.heading,
      ...(section.body ?? []),
      ...(section.bullets ?? []),
    ]),
  ].join(" "),
  category: item.eyebrow,
}));
