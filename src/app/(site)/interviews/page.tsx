import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db";
import { buildMetadata } from "@/lib/seo";
export const metadata = buildMetadata({
  title: "Interview Experiences",
  description: "Explore interview rounds, questions and results shared by CareerDrop candidates.",
  path: "/interviews",
});
async function Posts() {
  await connection();
  const posts = await db.interview.findMany({
    where: { status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      role: true,
      companyName: true,
      total: true,
      _count: { select: { likes: true, comments: true } },
    },
  });
  return posts.length ? (
    posts.map((p) => (
      <Link
        key={p.id}
        href={"/interviews/" + p.id}
        className="block space-y-2 rounded-xl border bg-card p-5 hover:border-primary"
      >
        <p className="font-medium text-brand-ink">{p.companyName}</p>
        <h2 className="text-xl font-semibold">{p.role}</h2>
        <p className="text-sm text-muted-foreground">
          {p.total} {p.total === 1 ? "round" : "rounds"} · {p._count.likes} likes · {p._count.comments}{" "}
          comments
        </p>
      </Link>
    ))
  ) : (
    <p>No experiences published yet. Be the first to share yours.</p>
  );
}
export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold">Interview Experiences</h1>
      <Link href="/interviews/submit" className={buttonVariants()}>
        Share your experience
      </Link>
      <Suspense fallback={<p>Loading experiences…</p>}>
        <Posts />
      </Suspense>
    </>
  );
}
