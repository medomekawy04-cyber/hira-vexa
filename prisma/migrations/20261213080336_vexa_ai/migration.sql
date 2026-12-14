-- CreateTable
CREATE TABLE "VexaAiRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaAiRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaAiBudget" (
    "period" TEXT NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VexaAiBudget_pkey" PRIMARY KEY ("period")
);

-- CreateIndex
CREATE INDEX "VexaAiRequest_userId_month_idx" ON "VexaAiRequest"("userId", "month");

-- CreateIndex
CREATE INDEX "VexaAiRequest_userId_createdAt_idx" ON "VexaAiRequest"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaAiRequest" ADD CONSTRAINT "VexaAiRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
