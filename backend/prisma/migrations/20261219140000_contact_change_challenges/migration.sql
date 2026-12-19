CREATE TABLE "ContactChangeChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "targetHash" TEXT NOT NULL,
    "targetCiphertext" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "requestIpHash" TEXT,
    "deliveryStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ContactChangeChallenge_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ContactChangeChallenge_tokenHash_key" ON "ContactChangeChallenge"("tokenHash");
CREATE INDEX "ContactChangeChallenge_userId_channel_createdAt_idx" ON "ContactChangeChallenge"("userId", "channel", "createdAt");
CREATE INDEX "ContactChangeChallenge_userId_consumedAt_expiresAt_idx" ON "ContactChangeChallenge"("userId", "consumedAt", "expiresAt");
CREATE INDEX "ContactChangeChallenge_targetHash_channel_createdAt_idx" ON "ContactChangeChallenge"("targetHash", "channel", "createdAt");

ALTER TABLE "ContactChangeChallenge"
ADD CONSTRAINT "ContactChangeChallenge_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
