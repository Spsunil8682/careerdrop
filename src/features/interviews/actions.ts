"use server";

import { trackAfterResponse } from "@/services/events";
import { headers, cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/admin-guard";
import { clientKey, rateLimit } from "@/lib/ratelimit";
import { upsertCompanyByName } from "@/repositories/catalog.repository";
import { parseExperience } from "@/validators/interview";

async function allowed(action: string, limit: number) {
  return (
    await rateLimit({
      key: "interviews:" + action + ":" + clientKey(await headers()),
      limit,
      windowSeconds: 600,
    })
  ).allowed;
}
const slow = "Too many requests. Try again in a few minutes.";
const idSchema = z.string().regex(/^c[a-z0-9]{24}$/);
const unavailable = "This experience or comment is no longer available.";

export async function submitExperience(data: FormData) {
  if (!(await allowed("submit", 5))) return slow;
  const parsed = parseExperience(data);
  if (!parsed.success) return parsed.error.issues[0].message;
  const submitted = await db.interview.create({ data: parsed.data });
  trackAfterResponse(await headers(), { kind: "interview_submit", interviewId: submitted.id });
  revalidatePath("/admin/interviews");
  return null;
}

export async function moderate(id: string, data: FormData) {
  await assertAdmin();
  idSchema.parse(id);
  const action = z.enum(["save", "approve", "reject", "delete", "removeComment"]).parse(data.get("action"));
  if (action === "removeComment") {
    await db.interviewComment.deleteMany({
      where: { id: idSchema.parse(data.get("commentId")), interviewId: id },
    });
  } else if (action === "delete") {
    await db.interview.deleteMany({ where: { id } });
  } else if (action === "reject") {
    await db.interview.update({ where: { id }, data: { status: "REJECTED" } });
  } else {
    const current = await db.interview.findUniqueOrThrow({ where: { id } });
    const parsed = parseExperience(data, current.anonymous);
    if (!parsed.success) return parsed.error.issues[0].message;
    const status = action === "approve" ? "APPROVED" : current.status;
    await db.$transaction(async (tx) => {
      const company =
        status === "APPROVED" ? await upsertCompanyByName({ name: parsed.data.companyName }, tx) : null;
      await tx.interview.update({
        where: { id, updatedAt: current.updatedAt },
        data: {
          ...parsed.data,
          status,
          companyId: company?.id ?? null,
          companyName: company?.name ?? parsed.data.companyName,
        },
      });
    });
  }
  revalidatePath("/admin/interviews");
  revalidatePath("/interviews");
  revalidatePath("/interviews/" + id);
  return null;
}

export async function interact(id: string, data: FormData) {
  idSchema.parse(id);
  if (!(await allowed("discussion", 30))) return slow;
  const like = data.get("action") === "like";
  const where = { id, status: "APPROVED" as const };
  if (like) {
    const jar = await cookies();
    const token = z.uuid().safeParse(jar.get("cd-interview")?.value).data ?? randomUUID();
    jar.set("cd-interview", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 31536000,
      path: "/",
    });
    const visitor = createHash("sha256")
      .update(id + token)
      .digest("hex");
    const inserted = await db.$transaction(async (tx) => {
      await tx.interview.findUniqueOrThrow({ where, select: { id: true } });
      return tx.interviewLike.createMany({ data: [{ interviewId: id, visitor }], skipDuplicates: true });
    });
    if (inserted.count) trackAfterResponse(await headers(), { kind: "interview_like", interviewId: id });
  } else {
    const body = z.string().trim().min(1).max(1500).safeParse(data.get("body"));
    if (!body.success) return "Write a comment of 1–1,500 characters.";
    const parentId = idSchema.nullable().parse(data.get("parentId"));
    if (
      parentId &&
      !(await db.interviewComment.findFirst({
        where: { id: parentId, interviewId: id, parentId: null, interview: { status: "APPROVED" } },
      }))
    )
      return unavailable;
    const recordId = randomUUID();
    await db.interview.update({ where, data: { comments: { create: { body: body.data, parentId } } } });
    trackAfterResponse(await headers(), {
      kind: parentId ? "interview_reply" : "interview_comment",
      interviewId: id,
      recordId,
    });
  }
  revalidatePath("/interviews/" + id);
  return null;
}
