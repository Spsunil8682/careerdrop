import { expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { interact, moderate, submitExperience } from "@/features/interviews/actions";
import { assertAdmin } from "@/lib/admin-guard";
import { resetDatabase } from "../helpers/db";

vi.mock("@/lib/admin-guard", () => ({ assertAdmin: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => ({ value: "2ebac3fd-d85b-4b46-9b20-8d03c9c0ba04" }), set: () => {} }),
}));
function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}
it("protects anonymous partial submissions, enforces review and moderates discussion", async () => {
  await resetDatabase();
  const data = form({
    companyName: "Example Labs",
    role: "Developer",
    total: "4",
    round: "Technical",
    experience: "How does a cache work?",
    anonymous: "on",
    author: "Private",
    linkedin: "https://example.com",
    status: "APPROVED",
  });
  expect(await submitExperience(data)).toBeNull();
  const post = await db.interview.findFirstOrThrow();
  expect(post).toMatchObject({ status: "PENDING", author: null, linkedin: null, companyId: null });
  const id = post.id;
  const like = form({ action: "like" });
  await expect(interact(id, like)).rejects.toMatchObject({ code: "P2025" });
  vi.mocked(assertAdmin).mockRejectedValueOnce(new Error("Unauthorized"));
  data.set("action", "approve");
  await expect(moderate(id, data)).rejects.toThrow("Unauthorized");
  data.set("role", "Engineer");
  expect(await moderate(id, data)).toBeNull();
  expect(await db.interview.findUnique({ where: { id } })).toMatchObject({
    status: "APPROVED",
    role: "Engineer",
    companyId: expect.any(String),
  });
  await interact(id, like);
  await interact(id, like);
  expect(await db.interviewLike.count()).toBe(1);
  await interact(id, form({ body: "Which language?" }));
  const parentId = (await db.interviewComment.findFirstOrThrow()).id;
  await interact(id, form({ body: "Java", parentId }));
  expect(await db.interviewComment.count()).toBe(2);
  await moderate(id, form({ action: "removeComment", commentId: parentId }));
  expect(await db.interviewComment.count()).toBe(0);
  await moderate(id, form({ action: "reject" }));
  await expect(interact(id, form({ body: "Hidden" }))).rejects.toMatchObject({ code: "P2025" });
  await moderate(id, form({ action: "delete" }));
  expect(await db.interviewLike.count()).toBe(0);
});
