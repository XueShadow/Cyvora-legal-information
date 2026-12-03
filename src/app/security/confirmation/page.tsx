import { FeedbackConfirmation } from "@/components/feedback-confirmation";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/security/confirmation",
  "Security report confirmation",
  "Check whether your security report was accepted for private email delivery.",
  { noIndex: true },
);

export default function SecurityConfirmationPage() {
  return <FeedbackConfirmation channel="security" />;
}
