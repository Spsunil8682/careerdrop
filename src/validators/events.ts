import { z } from "zod";

import { filters, pages } from "@/config/analytics";
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/);
const tag = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,59}$/)
  .refine((v) => !/[0-9]{7}/.test(v))
  .optional();
export const beacon = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("page_view"),
    page: z.enum(pages),
    source: tag,
    medium: tag,
    campaign: tag,
    referrer: z
      .string()
      .regex(/^[a-z0-9.-]{1,100}$/)
      .refine((v) => !/[0-9]{7}|^[\d.]+$/.test(v))
      .optional(),
  }),
  z.strictObject({ kind: z.literal("job_search") }),
  z.strictObject({ kind: z.literal("filter"), filter: z.enum(filters) }),
  z.strictObject({ kind: z.enum(["job_view", "bookmark", "unbookmark", "job_share"]), jobId: id }),
  z.strictObject({ kind: z.enum(["interview_view", "interview_share"]), interviewId: id }),
  z.strictObject({
    kind: z.literal("hr_contact"),
    methodId: id,
    action: z.enum(["email", "copy", "whatsapp"]),
  }),
]);
export type Beacon = z.infer<typeof beacon>;
export type TrackingEvent =
  | Beacon
  | { kind: "apply_click"; methodId: string }
  | { kind: "telegram_click" | "whatsapp_click"; placement: string }
  | { kind: "registration" }
  | {
      kind: "interview_submit" | "interview_like" | "interview_comment" | "interview_reply";
      interviewId: string;
      recordId?: string;
    };
