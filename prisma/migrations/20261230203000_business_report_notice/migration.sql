-- New opt-in columns and private notification outbox. Preserve existing schedules and records.
ALTER TABLE "BusinessReportSchedule" ADD COLUMN "emailRecipient" TEXT, ADD COLUMN "emailConsentVersion" TEXT;
CREATE TABLE "BusinessReportNotice" (
 "id" TEXT NOT NULL,
 "scheduleId" TEXT NOT NULL,
 "snapshotId" TEXT NOT NULL,
 "recipient" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "attempts" INTEGER NOT NULL DEFAULT 0,
 "claimedAt" TIMESTAMP(3),
 "acceptedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "BusinessReportNotice_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BusinessReportNotice_scheduleId_fkey" FOREIGN KEY("scheduleId") REFERENCES "BusinessReportSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportNotice_snapshotId_fkey" FOREIGN KEY("snapshotId") REFERENCES "BusinessReportSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportNotice_status_check" CHECK ("status" IN ('PENDING','SENDING','ACCEPTED','CANCELLED','EXPIRED','FAILED')),
 CONSTRAINT "BusinessReportNotice_attempts_check" CHECK ("attempts" BETWEEN 0 AND 3)
);
CREATE UNIQUE INDEX "BusinessReportNotice_snapshotId_key" ON "BusinessReportNotice"("snapshotId");
CREATE INDEX "BusinessReportNotice_status_createdAt_idx" ON "BusinessReportNotice"("status","createdAt");
