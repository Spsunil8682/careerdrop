import { z } from "zod";
import { REPORT_REASONS } from "@/config/options";
import { emailString } from "./common";

export const reportSchema = z.object({
  jobId: z.string().trim().min(1, "Choose the job you are reporting").max(40),
  reason: z.enum(REPORT_REASONS, { error: "Choose a reason" }),
  details: z.string().trim().max(1000).optional(),
  reporterEmail: z.union([emailString, z.literal("")]).optional(),
});
export type ReportInput = z.infer<typeof reportSchema>;
