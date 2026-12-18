import { z } from "zod";

const required = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Complete all required fields.")
    .max(max)
    .refine((v) => !v.includes("\0"));
export const roundsSchema = z
  .array(z.object({ name: required(100).or(z.literal("")), experience: required(6000).or(z.literal("")) }))
  .max(50)
  .refine(
    (rows) => rows.slice(1).every((row) => row.name && row.experience),
    "Complete or remove additional rounds.",
  )
  .transform((rows) => rows.filter((row) => row.name || row.experience));
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);
const schema = z
  .object({
    companyName: required(120),
    role: required(120),
    total: z.number().int().min(1).max(50),
    rounds: roundsSchema,
    result: optional(120),
    anonymous: z.boolean(),
    author: optional(80),
    linkedin: optional(300).refine(
      (v) =>
        !v ||
        (/^https:\/\/(?:www\.)?linkedin\.com\/in\/[a-z0-9_%.-]+\/?(?:[?#]\S*)?$/i.test(v) &&
          new URL(v).pathname.startsWith("/in/")),
      "Enter a LinkedIn profile URL starting with https://www.linkedin.com/in/",
    ),
  })
  .refine((v) => v.rounds.length <= v.total, "The number of rounds shared exceeds the total.");
export type Experience = z.infer<typeof schema>;

export function parseExperience(data: FormData, forceAnonymous = false) {
  const anonymous = forceAnonymous || data.has("anonymous");
  const descriptions = data.getAll("experience");
  return schema.safeParse({
    companyName: data.get("companyName"),
    role: data.get("role"),
    total: Number(data.get("total")),
    rounds: data.getAll("round").map((name, i) => ({
      name: typeof name === "string" ? name.trim() : name,
      experience: typeof descriptions[i] === "string" ? descriptions[i].trim() : descriptions[i],
    })),
    result: data.get("result") ?? "",
    anonymous,
    author: anonymous ? "" : (data.get("author") ?? ""),
    linkedin: anonymous ? "" : (data.get("linkedin") ?? ""),
  });
}

export const apiInterviewSchema = z
  .strictObject({
    companyName: required(120),
    role: required(120),
    total: z.number().int().min(1).max(50),
    rounds: z
      .array(
        z.strictObject({
          name: z.string().trim().max(100).default(""),
          experience: z.string().trim().max(6000).default(""),
        }),
      )
      .max(50)
      .default([]),
    result: z.string().max(120).default(""),
    anonymous: z.boolean().default(true),
    author: z.string().max(80).default(""),
    linkedin: z.string().max(300).default(""),
  })
  .transform((input) => (input.anonymous ? { ...input, author: "", linkedin: "" } : input))
  .pipe(schema);
