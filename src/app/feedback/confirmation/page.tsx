import { FeedbackConfirmation } from "@/components/feedback-confirmation";
import { createPageMetadata } from "@/lib/site-config";

export const metadata = createPageMetadata(
  "/feedback/confirmation",
  "Feedback confirmation",
  "Check whether your feedback was accepted for email delivery.",
  { noIndex: true },
);

export default function FeedbackConfirmationPage() {
  return <FeedbackConfirmation channel="feedback" />;
}
