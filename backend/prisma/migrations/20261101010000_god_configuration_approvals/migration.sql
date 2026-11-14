CREATE TABLE "GodConfigurationApproval" (
  "id" TEXT NOT NULL,
  "configurationId" TEXT NOT NULL,
  "stableId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "requestedVersion" INTEGER NOT NULL,
  "proposedValue" JSONB NOT NULL,
  "targetSnapshotVersion" INTEGER,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "requestedById" TEXT NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  "decidedById" TEXT,
  "decidedAt" TIMESTAMP(3),
  "decisionReason" TEXT,
  "appliedAt" TIMESTAMP(3),
  "resultVersion" INTEGER,
  CONSTRAINT "GodConfigurationApproval_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GodConfigurationApproval_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "GodConfiguration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "GodConfigurationApproval_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "GodConfigurationApproval_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "GodConfigurationApproval_status_requestedAt_idx" ON "GodConfigurationApproval"("status", "requestedAt");
CREATE INDEX "GodConfigurationApproval_configurationId_status_idx" ON "GodConfigurationApproval"("configurationId", "status");
CREATE INDEX "GodConfigurationApproval_requestedById_requestedAt_idx" ON "GodConfigurationApproval"("requestedById", "requestedAt");
CREATE INDEX "GodConfigurationApproval_decidedById_decidedAt_idx" ON "GodConfigurationApproval"("decidedById", "decidedAt");

CREATE UNIQUE INDEX "GodConfigurationApproval_one_pending_per_config" ON "GodConfigurationApproval"("configurationId") WHERE "status" = 'PENDING';
