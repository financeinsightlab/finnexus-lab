-- New private workspace invitation table; no existing data overwritten or deleted.
CREATE TABLE "BusinessWorkspaceInvitation" (
  "id" TEXT NOT NULL,
  "orgId" TEXT NOT NULL,
  "recipientEmail" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "redeemedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "BusinessWorkspaceInvitation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BusinessWorkspaceInvitation_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BusinessWorkspaceInvitation_tokenHash_key" ON "BusinessWorkspaceInvitation"("tokenHash");
CREATE INDEX "BusinessWorkspaceInvitation_orgId_expiresAt_idx" ON "BusinessWorkspaceInvitation"("orgId", "expiresAt");
