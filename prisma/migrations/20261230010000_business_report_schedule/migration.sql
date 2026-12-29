-- Additive company report schedule. No recurring deployment schedule is enabled by this migration.
CREATE TABLE "BusinessReportSchedule" (
 "id" TEXT NOT NULL,
 "orgId" TEXT NOT NULL,
 "ownerId" TEXT NOT NULL,
 "seriesId" TEXT NOT NULL,
 "label" TEXT NOT NULL,
 "sourceSchema" TEXT NOT NULL,
 "cadence" TEXT NOT NULL,
 "consentVersion" TEXT NOT NULL,
 "enabled" BOOLEAN NOT NULL DEFAULT true,
 "nextRunAt" TIMESTAMP(3) NOT NULL,
 "lastDatasetId" TEXT,
 "lastRunAt" TIMESTAMP(3),
 "lastStatus" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "BusinessReportSchedule_pkey" PRIMARY KEY("id"),
 CONSTRAINT "BusinessReportSchedule_orgId_fkey" FOREIGN KEY("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportSchedule_ownerId_fkey" FOREIGN KEY("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportSchedule_seriesId_orgId_fkey" FOREIGN KEY("seriesId","orgId") REFERENCES "BusinessDatasetSeries"("id","orgId") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportSchedule_cadence_check" CHECK ("cadence" IN ('daily','weekly','monthly'))
);
CREATE INDEX "BusinessReportSchedule_enabled_nextRunAt_idx" ON "BusinessReportSchedule"("enabled","nextRunAt");
CREATE INDEX "BusinessReportSchedule_orgId_createdAt_idx" ON "BusinessReportSchedule"("orgId","createdAt");
