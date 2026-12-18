import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { ExperienceForm, RemoveComment } from "@/features/interviews/forms";
import { roundsSchema } from "@/validators/interview";
export const metadata = { title: "Interview moderation" };
async function Queue() {
  await requireAdmin();
  const posts = await db.interview.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { comments: { orderBy: { createdAt: "desc" } } },
  });
  return posts.length ? (
    posts.map((p) => (
      <details key={p.id} className="space-y-4 rounded-xl border bg-card p-4 text-sm wrap-anywhere">
        <summary className="cursor-pointer font-semibold">
          {p.status} · {p.companyName} · {p.role} · {p.comments.length} comments
        </summary>
        <ExperienceForm
          key={p.updatedAt.toISOString()}
          initial={{
            id: p.id,
            role: p.role,
            companyName: p.companyName,
            total: p.total,
            rounds: roundsSchema.parse(p.rounds),
            result: p.result,
            anonymous: p.anonymous,
            author: p.author,
            linkedin: p.linkedin,
          }}
        />
        {p.comments.map((c) => (
          <div className="space-y-2 border-t pt-3" key={c.id}>
            <p>
              {c.parentId ? "Reply" : "Comment"} · {c.body}
            </p>
            <RemoveComment id={p.id} commentId={c.id} />
          </div>
        ))}
      </details>
    ))
  ) : (
    <p>No submissions yet.</p>
  );
}
export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Interview Experiences</h1>
      <details className="max-w-3xl space-y-4 rounded-xl border bg-card p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Add experience</summary>
        <ExperienceForm />
      </details>
      <Suspense fallback={<p>Loading…</p>}>
        <Queue />
      </Suspense>
    </div>
  );
}
