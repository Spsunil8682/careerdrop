import "server-only";
import { createPrismaClient, type PrismaClient } from "./prisma-client";

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.prisma ?? createPrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** Either the shared client or an interactive-transaction client. */
export type Db = Pick<
  PrismaClient,
  | "job" | "company" | "category" | "skill" | "jobSkill" | "jobSource" | "jobApplicationMethod"
  | "jobView" | "applicationClick" | "communityClick" | "jobReport" | "platformSettings"
  | "apiKey" | "auditLog" | "idempotencyRecord" | "rateLimitBucket" | "admin"
  | "$queryRaw" | "$executeRaw"
>;
