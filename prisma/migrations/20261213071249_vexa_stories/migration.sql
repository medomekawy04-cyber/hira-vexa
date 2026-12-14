-- CreateEnum
CREATE TYPE "VexaStoryAudience" AS ENUM ('PUBLIC', 'FRIENDS', 'CLOSE_FRIENDS', 'ONLY_ME');

-- CreateTable
CREATE TABLE "VexaStory" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'BLUE',
    "audience" "VexaStoryAudience" NOT NULL DEFAULT 'ONLY_ME',
    "image" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaStory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaStoryView" (
    "storyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "liked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "VexaStoryView_pkey" PRIMARY KEY ("storyId","userId")
);

-- CreateTable
CREATE TABLE "VexaCloseFriend" (
    "ownerId" TEXT NOT NULL,
    "friendId" TEXT NOT NULL,

    CONSTRAINT "VexaCloseFriend_pkey" PRIMARY KEY ("ownerId","friendId")
);

-- CreateTable
CREATE TABLE "VexaStoryReport" (
    "id" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "VexaStoryReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaStoryAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaStoryAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VexaStory_expiresAt_createdAt_idx" ON "VexaStory"("expiresAt", "createdAt");

-- CreateIndex
CREATE INDEX "VexaStory_authorId_expiresAt_idx" ON "VexaStory"("authorId", "expiresAt");

-- CreateIndex
CREATE INDEX "VexaStoryView_userId_idx" ON "VexaStoryView"("userId");

-- CreateIndex
CREATE INDEX "VexaCloseFriend_friendId_idx" ON "VexaCloseFriend"("friendId");

-- CreateIndex
CREATE INDEX "VexaStoryReport_reviewedAt_createdAt_idx" ON "VexaStoryReport"("reviewedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaStoryReport_storyId_userId_key" ON "VexaStoryReport"("storyId", "userId");

-- CreateIndex
CREATE INDEX "VexaStoryAction_userId_kind_createdAt_idx" ON "VexaStoryAction"("userId", "kind", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaStory" ADD CONSTRAINT "VexaStory_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStoryView" ADD CONSTRAINT "VexaStoryView_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "VexaStory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStoryView" ADD CONSTRAINT "VexaStoryView_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaCloseFriend" ADD CONSTRAINT "VexaCloseFriend_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaCloseFriend" ADD CONSTRAINT "VexaCloseFriend_friendId_fkey" FOREIGN KEY ("friendId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStoryReport" ADD CONSTRAINT "VexaStoryReport_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "VexaStory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStoryReport" ADD CONSTRAINT "VexaStoryReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaStoryAction" ADD CONSTRAINT "VexaStoryAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
