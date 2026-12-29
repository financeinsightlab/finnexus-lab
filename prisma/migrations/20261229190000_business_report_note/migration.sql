-- Add private report review notes without modifying any pre-existing rows or columns.
CREATE TABLE "BusinessReportNote" (
 "id" TEXT NOT NULL,
 "snapshotId" TEXT NOT NULL,
 "authorId" TEXT,
 "kind" TEXT NOT NULL,
 "body" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "BusinessReportNote_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BusinessReportNote_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "BusinessReportSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "BusinessReportNote_snapshotId_createdAt_idx" ON "BusinessReportNote"("snapshotId", "createdAt");
