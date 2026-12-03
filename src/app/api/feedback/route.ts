import { processFeedbackSubmission } from "@/lib/feedback/submission";
import { feedbackSchema } from "@/lib/feedback/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return processFeedbackSubmission(request, "feedback", feedbackSchema);
}
