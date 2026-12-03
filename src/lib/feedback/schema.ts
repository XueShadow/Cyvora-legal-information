import { z } from "zod";

const optionalEmail = z.union([z.literal(""), z.email()]).optional();
const safeHeaderText = z.string()
  .trim()
  .min(3)
  .max(120)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Use a subject without control characters.");

export const feedbackSchema = z.object({
  category: z.enum(["bug_report", "suggestion", "feature_request", "other", "security_report"]),
  subject: safeHeaderText,
  description: z.string().trim().min(20).max(5000),
  replyEmail: optionalEmail,
  appVersion: z.string().trim().max(100).optional(),
  androidVersion: z.string().trim().max(100).optional(),
  deviceModel: z.string().trim().max(100).optional(),
  rating: z.number().int().min(1).max(5).optional(),
}).strict();

export type FeedbackSubmission = z.infer<typeof feedbackSchema>;
