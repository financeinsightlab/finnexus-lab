-- Additive server-wide inference kill switch; no provider keys or user data stored.
CREATE TABLE "AIControlState" (
 "id" TEXT NOT NULL,
 "disabled" BOOLEAN NOT NULL DEFAULT false,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AIControlState_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AIControlState_singleton" CHECK ("id"='global')
);
