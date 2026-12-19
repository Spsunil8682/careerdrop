-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "dedupe" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "visitor" TEXT NOT NULL,
    "session" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "jobId" TEXT,
    "interviewId" TEXT,
    "detail" TEXT,
    "source" TEXT,
    "medium" TEXT,
    "campaign" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsEvent_dedupe_key" ON "AnalyticsEvent"("dedupe");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_createdAt_visitor_idx" ON "AnalyticsEvent"("createdAt", "visitor");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_kind_createdAt_jobId_idx" ON "AnalyticsEvent"("kind", "createdAt", "jobId");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_interviewId_createdAt_idx" ON "AnalyticsEvent"("interviewId", "createdAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_session_createdAt_idx" ON "AnalyticsEvent"("session", "createdAt");

