-- CreateTable
CREATE TABLE "VexaStoryReply" (
    "id" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaStoryReply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaStorySave" (
    "storyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaStorySave_pkey" PRIMARY KEY ("storyId","userId")
);

-- CreateIndex
CREATE INDEX "VexaStoryReply_storyId_createdAt_idx" ON "VexaStoryReply"("storyId", "createdAt");

-- CreateIndex
CREATE INDEX "VexaStoryReply_userId_idx" ON "VexaStoryReply"("userId");

-- CreateIndex
CREATE INDEX "VexaStorySave_userId_createdAt_idx" ON "VexaStorySave"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaStoryReply" ADD CONSTRAINT "VexaStoryReply_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "VexaStory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStoryReply" ADD CONSTRAINT "VexaStoryReply_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStorySave" ADD CONSTRAINT "VexaStorySave_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "VexaStory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStorySave" ADD CONSTRAINT "VexaStorySave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
