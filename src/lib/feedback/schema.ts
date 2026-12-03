import { z } from "zod";

const optionalEmail = z.union([z.literal(""), z.email().trim()]).optional();
const optionalRating = z.union([
  z.number().int().min(1).max(5),
  z.null(),
]).optional();
const safeHeaderText = z.string()
  .trim()
  .min(3)
  .max(120)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Use a subject without control characters.");

const submissionFields = {
  subject: safeHeaderText,
  description: z.string().trim().min(20).max(5000),
  replyEmail: optionalEmail,
  appVersion: z.string().trim().max(100).optional(),
  androidVersion: z.string().trim().max(100).optional(),
  deviceModel: z.string().trim().max(100).optional(),
  rating: optionalRating,
  website: z.string().max(0).optional(),
};

export const feedbackSchema = z.object({
  category: z.enum(["bug_report", "suggestion", "feature_request", "other"]),
  ...submissionFields,
}).strict();

export const securityReportSchema = z.object({
  category: z.literal("security_report"),
  ...submissionFields,
}).strict();

export type FeedbackSubmission =
  | z.infer<typeof feedbackSchema>
  | z.infer<typeof securityReportSchema>;
