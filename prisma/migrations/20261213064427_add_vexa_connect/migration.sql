-- AlterTable
ALTER TABLE "User" ADD COLUMN     "socialDiscoverable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "socialPrivate" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "VexaFollow" (
    "followerId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "accepted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaFollow_pkey" PRIMARY KEY ("followerId","targetId")
);

-- CreateTable
CREATE TABLE "VexaFriend" (
    "pairKey" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "accepted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaFriend_pkey" PRIMARY KEY ("pairKey")
);

-- CreateTable
CREATE TABLE "VexaSocialReport" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "VexaSocialReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaSocialAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaSocialAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VexaFollow_targetId_accepted_idx" ON "VexaFollow"("targetId", "accepted");

-- CreateIndex
CREATE INDEX "VexaFollow_followerId_accepted_idx" ON "VexaFollow"("followerId", "accepted");

-- CreateIndex
CREATE INDEX "VexaFriend_requesterId_accepted_idx" ON "VexaFriend"("requesterId", "accepted");

-- CreateIndex
CREATE INDEX "VexaFriend_recipientId_accepted_idx" ON "VexaFriend"("recipientId", "accepted");

-- CreateIndex
CREATE INDEX "VexaSocialReport_reviewedAt_createdAt_idx" ON "VexaSocialReport"("reviewedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaSocialReport_reporterId_targetId_key" ON "VexaSocialReport"("reporterId", "targetId");

-- CreateIndex
CREATE INDEX "VexaSocialAction_userId_createdAt_idx" ON "VexaSocialAction"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaFollow" ADD CONSTRAINT "VexaFollow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaFollow" ADD CONSTRAINT "VexaFollow_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaFriend" ADD CONSTRAINT "VexaFriend_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaFriend" ADD CONSTRAINT "VexaFriend_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaSocialReport" ADD CONSTRAINT "VexaSocialReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaSocialReport" ADD CONSTRAINT "VexaSocialReport_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaSocialAction" ADD CONSTRAINT "VexaSocialAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
