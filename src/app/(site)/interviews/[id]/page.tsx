import { ViewBeacon } from "@/features/jobs/components/view-beacon";
import { cache, Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/seo";
import { db } from "@/lib/db";
import { roundsSchema } from "@/validators/interview";
import { CommentForm, Reactions } from "@/features/interviews/forms";

const load = cache(async (id: string) => {
  await connection();
  const post = await db.interview.findFirst({
    where: { id, status: "APPROVED" },
    include: {
      _count: { select: { likes: true } },
      comments: {
        where: { parentId: null },
        orderBy: { createdAt: "desc" },
        include: { replies: { orderBy: { createdAt: "asc" } } },
      },
    },
  });
  if (!post) notFound();
  return { ...post, rounds: roundsSchema.parse(post.rounds) };
});
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await load((await params).id);
  return buildMetadata({
    title: p.role + " interview at " + p.companyName,
    description: p.rounds[0]?.experience || `${p.role} interview experience at ${p.companyName}.`,
    path: "/interviews/" + p.id,
    type: "article",
  });
}
async function Story({ params }: Props) {
  const p = await load((await params).id);
  return (
    <>
      <ViewBeacon interviewId={p.id} />
      <h1 className="text-3xl font-bold">
        {p.role} interview at {p.companyName}
      </h1>
      <p className="text-muted-foreground">
        {p.total} total {p.total === 1 ? "round" : "rounds"} ·{" "}
        {p.anonymous ? "Anonymous" : p.author || "Contributor"}{" "}
        {!p.anonymous && p.linkedin && (
          <a href={p.linkedin} rel="nofollow ugc noreferrer" className="underline">
            LinkedIn
          </a>
        )}
      </p>
      {p.rounds.map((r, i) => (
        <section key={i} className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">
            Round {i + 1}
            {r.name && ` · ${r.name}`}
          </h2>
          {r.experience && <p className="whitespace-pre-wrap leading-7">{r.experience}</p>}
        </section>
      ))}
      {p.result && (
        <p>
          <strong>Interview result</strong> · {p.result}
        </p>
      )}
      <Reactions id={p.id} count={p._count.likes} />
      <h2 className="border-t pt-6 text-xl font-semibold">Comments</h2>
      <CommentForm id={p.id} />
      {p.comments.map((c) => (
        <article key={c.id} className="space-y-3 border-t pt-4">
          <p className="whitespace-pre-wrap">{c.body}</p>
          {c.replies.map((r) => (
            <p key={r.id} className="ml-4 border-l-2 pl-4 whitespace-pre-wrap">
              {r.body}
            </p>
          ))}
          <details>
            <summary className="mb-3 cursor-pointer text-sm text-brand-ink">Reply</summary>
            <CommentForm id={p.id} parentId={c.id} />
          </details>
        </article>
      ))}
    </>
  );
}
export default function Page(props: Props) {
  return (
    <>
      <Link href="/interviews" className="text-brand-ink">
        ← All experiences
      </Link>
      <Suspense fallback={<p>Loading experience…</p>}>
        <Story {...props} />
      </Suspense>
    </>
  );
}
