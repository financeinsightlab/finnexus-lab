CREATE TABLE "BusinessReportReview" (
 "snapshotId" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "revision" INTEGER NOT NULL DEFAULT 0,
 "submittedById" TEXT,
 "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "BusinessReportReview_pkey" PRIMARY KEY ("snapshotId"),
 CONSTRAINT "BusinessReportReview_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "BusinessReportSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportReview_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportReview_status_check" CHECK ("status" IN ('DRAFT','SUBMITTED','APPROVED','NEEDS_CHANGES'))
);
CREATE TABLE "BusinessReportReviewEvent" (
 "id" TEXT NOT NULL,
 "snapshotId" TEXT NOT NULL,
 "revision" INTEGER NOT NULL,
 "actorId" TEXT,
 "actorRole" TEXT NOT NULL,
 "action" TEXT NOT NULL,
 "status" TEXT NOT NULL,
 "reason" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "BusinessReportReviewEvent_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BusinessReportReviewEvent_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "BusinessReportSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessReportReviewEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BusinessReportReviewEvent_snapshotId_revision_key" ON "BusinessReportReviewEvent"("snapshotId","revision");
