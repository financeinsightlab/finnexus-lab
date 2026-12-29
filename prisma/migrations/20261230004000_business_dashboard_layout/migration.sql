-- Additive private per-member KPI layout. Stores only generic metric identifiers, not customer financial values.
CREATE TABLE "BusinessDashboardLayout" (
 "orgId" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "pins" JSONB NOT NULL,
 "revision" INTEGER NOT NULL DEFAULT 1,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BusinessDashboardLayout_pkey" PRIMARY KEY ("orgId","userId"),
 CONSTRAINT "BusinessDashboardLayout_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessDashboardLayout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "BusinessDashboardLayout_shape_check" CHECK (jsonb_typeof("pins")='array' AND jsonb_array_length("pins")<=12 AND "revision">0)
);
CREATE INDEX "BusinessDashboardLayout_userId_idx" ON "BusinessDashboardLayout"("userId");
