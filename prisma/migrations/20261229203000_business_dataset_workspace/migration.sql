-- Additive private company profiles and encrypted original datasets.
CREATE TABLE "BusinessDataProfile" (
 "orgId" TEXT NOT NULL,
 "industry" TEXT NOT NULL DEFAULT '',
 "natureOfWork" TEXT NOT NULL DEFAULT '',
 "currency" TEXT NOT NULL DEFAULT 'INR',
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BusinessDataProfile_pkey" PRIMARY KEY ("orgId"),
 CONSTRAINT "BusinessDataProfile_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "BusinessDatasetSeries" (
 "id" TEXT NOT NULL,
 "orgId" TEXT NOT NULL,
 "nextVersion" INTEGER NOT NULL DEFAULT 1,
 CONSTRAINT "BusinessDatasetSeries_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BusinessDatasetSeries_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BusinessDatasetSeries_id_orgId_key" ON "BusinessDatasetSeries"("id","orgId");
CREATE INDEX "BusinessDatasetSeries_orgId_idx" ON "BusinessDatasetSeries"("orgId");
CREATE TABLE "BusinessDataset" (
 "id" TEXT NOT NULL,
 "orgId" TEXT NOT NULL,
 "seriesId" TEXT NOT NULL,
 "createdById" TEXT,
 "fileName" TEXT NOT NULL,
 "label" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "periodStart" TEXT,
 "periodEnd" TEXT,
 "byteCount" INTEGER NOT NULL,
 "ciphertext" BYTEA NOT NULL,
 "nonce" BYTEA NOT NULL,
 "tag" BYTEA NOT NULL,
 "consentVersion" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "archivedAt" TIMESTAMP(3),
 CONSTRAINT "BusinessDataset_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BusinessDataset_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessDataset_seriesId_orgId_fkey" FOREIGN KEY ("seriesId","orgId") REFERENCES "BusinessDatasetSeries"("id","orgId") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessDataset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "BusinessDataset_shape_check" CHECK ("byteCount">0 AND "byteCount"<=2000000 AND octet_length("ciphertext")="byteCount" AND octet_length("nonce")=12 AND octet_length("tag")=16 AND "version">0),
 CONSTRAINT "BusinessDataset_period_check" CHECK (("periodStart" IS NULL AND "periodEnd" IS NULL) OR ("periodStart" IS NOT NULL AND "periodEnd" IS NOT NULL AND "periodStart"<="periodEnd"))
);
CREATE UNIQUE INDEX "BusinessDataset_orgId_seriesId_version_key" ON "BusinessDataset"("orgId","seriesId","version");
CREATE INDEX "BusinessDataset_orgId_archivedAt_createdAt_idx" ON "BusinessDataset"("orgId","archivedAt","createdAt");
CREATE INDEX "BusinessDataset_seriesId_idx" ON "BusinessDataset"("seriesId");
