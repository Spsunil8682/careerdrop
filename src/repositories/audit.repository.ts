import { db, type Db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/types/actor";

export interface AuditEntry {
  actor: Actor;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Prisma.InputJsonValue;
  requestId?: string;
}

export function writeAudit(entry: AuditEntry, c: Db = db) {
  return c.auditLog.create({
    data: {
      actorType: entry.actor.type,
      actorId: entry.actor.id ?? null,
      actorLabel: entry.actor.label,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      summary: entry.summary,
      metadata: entry.metadata,
      requestId: entry.requestId,
    },
  });
}

export function listAudit(filter: { entityType?: string; entityId?: string; action?: string; take?: number; skip?: number }) {
  return db.auditLog.findMany({
    where: { entityType: filter.entityType, entityId: filter.entityId, action: filter.action },
    orderBy: { createdAt: "desc" },
    take: filter.take ?? 50,
    skip: filter.skip ?? 0,
  });
}

export function countAudit(filter: { entityType?: string; entityId?: string; action?: string }) {
  return db.auditLog.count({ where: filter });
}
