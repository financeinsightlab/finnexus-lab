-- Add only a new child table for explicitly saved aggregate business summaries.
-- Existing User, Organization and all CMS/admin records are unchanged.
CREATE TABLE "BusinessReportSnapshot" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "orgId" TEXT,
  "label" TEXT NOT NULL,
  "periodStart" TEXT NOT NULL,
  "snapshotDate" TEXT NOT NULL,
  "reports" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BusinessReportSnapshot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BusinessReportSnapshot_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BusinessReportSnapshot_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "BusinessReportSnapshot_ownerId_orgId_createdAt_idx" ON "BusinessReportSnapshot"("ownerId", "orgId", "createdAt");
CREATE INDEX "BusinessReportSnapshot_orgId_createdAt_idx" ON "BusinessReportSnapshot"("orgId", "createdAt");
