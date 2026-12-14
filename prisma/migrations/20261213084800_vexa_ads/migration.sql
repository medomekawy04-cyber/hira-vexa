-- CreateEnum
CREATE TYPE "VexaAdPlacement" AS ENUM ('JOBS', 'HOME', 'FEED', 'STORIES');

-- CreateEnum
CREATE TYPE "VexaAdEventKind" AS ENUM ('VIEW', 'CLICK');

-- CreateTable
CREATE TABLE "VexaAdCampaign" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "placement" "VexaAdPlacement" NOT NULL,
    "days" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "testOnly" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "stoppedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaAdCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaAdEvent" (
    "campaignId" TEXT NOT NULL,
    "viewerId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "kind" "VexaAdEventKind" NOT NULL,

    CONSTRAINT "VexaAdEvent_pkey" PRIMARY KEY ("campaignId","viewerId","day","kind")
);

-- CreateIndex
CREATE INDEX "VexaAdCampaign_placement_testOnly_endsAt_stoppedAt_idx" ON "VexaAdCampaign"("placement", "testOnly", "endsAt", "stoppedAt");

-- CreateIndex
CREATE INDEX "VexaAdCampaign_jobId_createdAt_idx" ON "VexaAdCampaign"("jobId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaAdCampaign_jobId_requestId_key" ON "VexaAdCampaign"("jobId", "requestId");

-- CreateIndex
CREATE INDEX "VexaAdEvent_viewerId_idx" ON "VexaAdEvent"("viewerId");

-- CreateIndex
CREATE INDEX "VexaAdEvent_campaignId_kind_idx" ON "VexaAdEvent"("campaignId", "kind");

-- AddForeignKey
ALTER TABLE "VexaAdCampaign" ADD CONSTRAINT "VexaAdCampaign_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "EmployerJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaAdEvent" ADD CONSTRAINT "VexaAdEvent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "VexaAdCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaAdEvent" ADD CONSTRAINT "VexaAdEvent_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
