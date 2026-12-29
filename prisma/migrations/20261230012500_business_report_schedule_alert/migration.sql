-- Only private, aggregate KPI threshold audit records; no external notification delivery.
ALTER TABLE "BusinessReportSchedule" ADD COLUMN "alertRule" JSONB;
CREATE TABLE "BusinessReportScheduleAlert" (
 "id" TEXT NOT NULL,
 "scheduleId" TEXT NOT NULL,
 "snapshotId" TEXT NOT NULL,
 "metric" TEXT NOT NULL,
 "unit" TEXT NOT NULL,
 "operator" TEXT NOT NULL,
 "threshold" TEXT NOT NULL,
 "actual" TEXT,
 "status" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "BusinessReportScheduleAlert_pkey" PRIMARY KEY("id"),
 CONSTRAINT "BusinessReportScheduleAlert_scheduleId_fkey" FOREIGN KEY("scheduleId") REFERENCES "BusinessReportSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportScheduleAlert_snapshotId_fkey" FOREIGN KEY("snapshotId") REFERENCES "BusinessReportSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportScheduleAlert_status_check" CHECK ("status" IN ('TRIGGERED','NOT_TRIGGERED','UNAVAILABLE'))
);
CREATE UNIQUE INDEX "BusinessReportScheduleAlert_snapshotId_key" ON "BusinessReportScheduleAlert"("snapshotId");
CREATE INDEX "BusinessReportScheduleAlert_scheduleId_createdAt_idx" ON "BusinessReportScheduleAlert"("scheduleId","createdAt");
