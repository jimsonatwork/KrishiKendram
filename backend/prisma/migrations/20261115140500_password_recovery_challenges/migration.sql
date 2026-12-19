CREATE TABLE "PasswordRecoveryChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "identifierHash" TEXT NOT NULL,
    "requestIpHash" TEXT,
    "channel" TEXT,
    "tokenHash" TEXT,
    "deliveryStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PasswordRecoveryChallenge_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PasswordRecoveryChallenge_identifierHash_createdAt_idx"
ON "PasswordRecoveryChallenge"("identifierHash", "createdAt");

CREATE INDEX "PasswordRecoveryChallenge_requestIpHash_createdAt_idx"
ON "PasswordRecoveryChallenge"("requestIpHash", "createdAt");

CREATE INDEX "PasswordRecoveryChallenge_userId_consumedAt_expiresAt_idx"
ON "PasswordRecoveryChallenge"("userId", "consumedAt", "expiresAt");

ALTER TABLE "PasswordRecoveryChallenge"
ADD CONSTRAINT "PasswordRecoveryChallenge_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
