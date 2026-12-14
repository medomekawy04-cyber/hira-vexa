-- CreateTable
CREATE TABLE "VexaConversation" (
    "id" TEXT NOT NULL,
    "seekerId" TEXT NOT NULL,
    "jobId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "VexaMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaChatBlock" (
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaChatBlock_pkey" PRIMARY KEY ("blockerId","blockedId")
);

-- CreateTable
CREATE TABLE "VexaChatReport" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "VexaChatReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VexaConversation_seekerId_jobId_key" ON "VexaConversation"("seekerId", "jobId");

-- CreateIndex
CREATE INDEX "VexaMessage_conversationId_createdAt_id_idx" ON "VexaMessage"("conversationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaMessage_conversationId_readAt_idx" ON "VexaMessage"("conversationId", "readAt");

-- CreateIndex
CREATE INDEX "VexaMessage_senderId_createdAt_idx" ON "VexaMessage"("senderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaMessage_conversationId_senderId_clientId_key" ON "VexaMessage"("conversationId", "senderId", "clientId");

-- CreateIndex
CREATE INDEX "VexaChatBlock_blockedId_idx" ON "VexaChatBlock"("blockedId");

-- CreateIndex
CREATE INDEX "VexaChatReport_reviewedAt_createdAt_idx" ON "VexaChatReport"("reviewedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaChatReport_conversationId_reporterId_key" ON "VexaChatReport"("conversationId", "reporterId");

-- AddForeignKey
ALTER TABLE "VexaConversation" ADD CONSTRAINT "VexaConversation_seekerId_jobId_fkey" FOREIGN KEY ("seekerId", "jobId") REFERENCES "JobApplication"("userId", "jobId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaMessage" ADD CONSTRAINT "VexaMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "VexaConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaMessage" ADD CONSTRAINT "VexaMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaChatBlock" ADD CONSTRAINT "VexaChatBlock_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaChatBlock" ADD CONSTRAINT "VexaChatBlock_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaChatReport" ADD CONSTRAINT "VexaChatReport_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "VexaConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaChatReport" ADD CONSTRAINT "VexaChatReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
