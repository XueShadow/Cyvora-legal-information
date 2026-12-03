import { processFeedbackSubmission } from "@/lib/feedback/submission";
import { securityReportSchema } from "@/lib/feedback/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return processFeedbackSubmission(request, "security", securityReportSchema);
}
