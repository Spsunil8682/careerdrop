import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JobActionsBar } from "@/features/admin/components/job-actions-bar";
import { JobForm } from "@/features/admin/components/job-form";
import { rowToValues } from "@/features/admin/components/job-form-values";
import { SocialPostsCard } from "@/features/admin/components/social-posts";
import { TelegramJobCard, type TelegramJobStatus } from "@/features/admin/components/telegram-card";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { AuditList } from "@/features/admin/components/audit-list";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/admin-guard";
import { toPublicJob } from "@/lib/job-dto";
import { buildSocialPosts, telegramJoinUrl } from "@/lib/social";
import * as audit from "@/repositories/audit.repository";
import * as catalog from "@/repositories/catalog.repository";
import * as jobRepo from "@/repositories/job.repository";
import { jobUrl } from "@/services/job.service";
import { isTelegramConfigured, telegramChannel } from "@/services/telegram.service";
import { getCommunityLinks } from "@/services/public-jobs";

export const metadata: Metadata = { title: "Edit job" };

async function Content({ params }: { params: PageProps<"/admin/jobs/[id]">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const job = await jobRepo.findByIdFull(id);
  if (!job) notFound();
  const [categories, sources, history] = await Promise.all([catalog.listCategories(true), catalog.listSources(true), audit.listAudit({ entityType: "Job", entityId: id, take: 30 })]);
  const joinUrl = telegramJoinUrl((await getCommunityLinks()).telegram, telegramChannel());
  const posts = job.status === "PUBLISHED" ? buildSocialPosts(toPublicJob(job), jobUrl(job.slug), joinUrl) : null;

  const lastTelegram = history.find((h) => h.action === "telegram.posted" || h.action === "telegram.failed");
  const telegram: TelegramJobStatus | null = lastTelegram
    ? { status: lastTelegram.action === "telegram.posted" ? "posted" : "failed", at: lastTelegram.createdAt.toISOString(), detail: lastTelegram.action === "telegram.failed" ? lastTelegram.summary : null }
    : null;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold">{job.title}</h1><StatusBadge status={job.status} /></div>
        <p className="text-sm text-muted-foreground">{job.company.name} · /jobs/{job.slug}</p>
        <JobActionsBar id={job.id} slug={job.slug} status={job.status} isFeatured={job.isFeatured} />
      </div>
      {posts && <TelegramJobCard jobId={job.id} configured={isTelegramConfigured()} channel={telegramChannel()} last={telegram} />}
      {posts && <SocialPostsCard posts={posts} />}
      <JobForm jobId={job.id} status={job.status} initial={rowToValues(job)} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} sources={sources.map((s) => ({ slug: s.slug, name: s.name }))} />
      <Card>
        <CardHeader><CardTitle>Publishing history</CardTitle></CardHeader>
        <CardContent><AuditList entries={history} empty="No history yet." /></CardContent>
      </Card>
    </div>
  );
}

export default function EditJobPage({ params }: PageProps<"/admin/jobs/[id]">) {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}><Content params={params} /></Suspense>;
}
