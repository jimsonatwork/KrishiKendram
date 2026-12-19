CREATE TABLE "UserPrivacyConsentEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "policyVersion" TEXT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'SELF_SERVICE',
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserPrivacyConsentEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UserPrivacyConsentEvent_userId_purpose_createdAt_idx"
  ON "UserPrivacyConsentEvent"("userId", "purpose", "createdAt");
CREATE INDEX "UserPrivacyConsentEvent_actorId_createdAt_idx"
  ON "UserPrivacyConsentEvent"("actorId", "createdAt");
CREATE INDEX "UserPrivacyConsentEvent_purpose_decision_createdAt_idx"
  ON "UserPrivacyConsentEvent"("purpose", "decision", "createdAt");

ALTER TABLE "UserPrivacyConsentEvent"
  ADD CONSTRAINT "UserPrivacyConsentEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
