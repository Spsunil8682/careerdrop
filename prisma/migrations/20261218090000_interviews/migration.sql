-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "Interview" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyId" TEXT,
    "role" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "rounds" JSONB NOT NULL,
    "result" TEXT,
    "anonymous" BOOLEAN NOT NULL,
    "author" TEXT,
    "linkedin" TEXT,
    "status" "InterviewStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewLike" (
    "interviewId" TEXT NOT NULL,
    "visitor" TEXT NOT NULL,

    CONSTRAINT "InterviewLike_pkey" PRIMARY KEY ("interviewId","visitor")
);

-- CreateTable
CREATE TABLE "InterviewComment" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "parentId" TEXT,

    CONSTRAINT "InterviewComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Interview_status_createdAt_idx" ON "Interview"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Interview_companyId_idx" ON "Interview"("companyId");

-- CreateIndex
CREATE INDEX "InterviewComment_interviewId_createdAt_idx" ON "InterviewComment"("interviewId", "createdAt");

-- CreateIndex
CREATE INDEX "InterviewComment_parentId_idx" ON "InterviewComment"("parentId");

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewLike" ADD CONSTRAINT "InterviewLike_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewComment" ADD CONSTRAINT "InterviewComment_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewComment" ADD CONSTRAINT "InterviewComment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "InterviewComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

