import { z } from "zod";
import { AppError } from "@/lib/errors";
import { checkDuplicate, createJob } from "@/services/job.service";
import { publisherMeta } from "@/services/publisher-meta";
import { apiDuplicateCheckSchema } from "@/validators/api";
import { applicationMethodSchema, jobObject, refineJob } from "@/validators/job";
import type { ApiContext } from "@/lib/api-handler";

const [link, email, phone] = applicationMethodSchema.options;
const draft = z.strictObject({
  job: refineJob(jobObject.strict().extend({
    applicationMethods: z.array(z.discriminatedUnion("type", [
      link, email.safeExtend({ publicContactVerified: z.literal(true) }),
      phone.safeExtend({ publicContactVerified: z.literal(true) }),
    ])).max(6).optional(),
  })),
  confirmed: z.literal(true),
  confirmedPossibleMatchIds: z.array(z.string().min(1)).max(100).optional(),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_.:-]{8,128}$/),
});
const schemas = {
  getMeta: z.strictObject({}),
  checkDuplicate: apiDuplicateCheckSchema.strict().extend({ workMode: jobObject.shape.workMode }),
  createDraft: draft,
};
const descriptions = {
  getMeta: "Read the current category and source slugs and job enums.",
  checkDuplicate: "Check for exact and possible matches before creating a job.",
  createDraft: "Save an unpublished draft only after explicit approval of the exact preview. Confirm reviewed possible match IDs and reuse the same idempotency key only for retries.",
};
export const tools = Object.entries(schemas).map(([name, schema]) => ({
  name, description: descriptions[name as keyof typeof descriptions],
  inputSchema: z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }),
  annotations: { readOnlyHint: name !== "createDraft", destructiveHint: false, idempotentHint: true },
}));

export async function runTool(name: string, args: unknown, { actor, requestId }: ApiContext) {
  switch (name) {
    case "getMeta":
      schemas.getMeta.parse(args);
      return publisherMeta();
    case "checkDuplicate": {
      const matches = await checkDuplicate(schemas.checkDuplicate.parse(args));
      return {
        isDuplicate: matches.some((m) => m.level === "exact"),
        hasPossibleDuplicates: matches.some((m) => m.level === "possible"),
        matches,
      };
    }
    case "createDraft": {
      const { job, confirmedPossibleMatchIds = [] } = draft.parse(args);
      const meta = await publisherMeta();
      if ((job.categorySlug && !meta.categories.some(c => c.slug === job.categorySlug)) ||
          (job.sourceSlug && !meta.sources.some(s => s.slug === job.sourceSlug))) {
        throw new AppError("UNKNOWN_REFERENCE", "Refresh category and source slugs using getMeta.");
      }
      const saved = await createJob(job, { actor, requestId }, { publish: false, confirmedPossibleMatchIds });
      if (saved.status !== "DRAFT") throw new AppError("INTERNAL_ERROR", "Unexpected draft status.");
      return { id: saved.id, status: saved.status, publicUrl: null };
    }
    default:
      throw new AppError("BAD_REQUEST", "Unknown tool.");
  }
}
