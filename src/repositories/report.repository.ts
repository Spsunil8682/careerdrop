import { db } from "@/lib/db";
import type { ReportReason, ReportStatus } from "@/config/options";

export const createReport = (data: { jobId: string; reason: ReportReason; details?: string; reporterEmail?: string }) =>
  db.jobReport.create({ data });

export async function listReports(f: { status?: ReportStatus; page: number; pageSize?: number }) {
  const pageSize = f.pageSize ?? 25;
  const [total, items] = await Promise.all([
    db.jobReport.count({ where: { status: f.status } }),
    db.jobReport.findMany({
      where: { status: f.status },
      include: { job: { select: { id: true, title: true, slug: true, status: true, company: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { items, total, page: f.page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export const getReport = (id: string) => db.jobReport.findUnique({ where: { id }, include: { job: true } });
export const resolveReport = (id: string, status: ReportStatus, note?: string) =>
  db.jobReport.update({ where: { id }, data: { status, resolutionNote: note, resolvedAt: status === "OPEN" ? null : new Date() } });
export const openReportCount = () => db.jobReport.count({ where: { status: "OPEN" } });
export const recentReportCount = (jobId: string, since: Date) => db.jobReport.count({ where: { jobId, createdAt: { gte: since } } });
