-- CreateEnum
CREATE TYPE "VexaPostAudience" AS ENUM ('PUBLIC', 'FRIENDS', 'ONLY_ME');

-- CreateEnum
CREATE TYPE "VexaReactionKind" AS ENUM ('LIKE', 'SUPPORT', 'CELEBRATE');

-- CreateTable
CREATE TABLE "VexaPost" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "audience" "VexaPostAudience" NOT NULL DEFAULT 'FRIENDS',
    "image" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaPostReaction" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "VexaReactionKind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaPostReaction_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "VexaPostComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "parentId" TEXT,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaPostComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaPostSave" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaPostSave_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "VexaPostReport" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "VexaPostReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaFeedAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaFeedAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VexaPost_authorId_createdAt_idx" ON "VexaPost"("authorId", "createdAt");

-- CreateIndex
CREATE INDEX "VexaPost_audience_createdAt_id_idx" ON "VexaPost"("audience", "createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaPost_createdAt_id_idx" ON "VexaPost"("createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaPostReaction_userId_idx" ON "VexaPostReaction"("userId");

-- CreateIndex
CREATE INDEX "VexaPostComment_postId_createdAt_id_idx" ON "VexaPostComment"("postId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaPostComment_parentId_idx" ON "VexaPostComment"("parentId");

-- CreateIndex
CREATE INDEX "VexaPostComment_userId_idx" ON "VexaPostComment"("userId");

-- CreateIndex
CREATE INDEX "VexaPostSave_userId_createdAt_idx" ON "VexaPostSave"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "VexaPostReport_reviewedAt_createdAt_idx" ON "VexaPostReport"("reviewedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaPostReport_postId_userId_key" ON "VexaPostReport"("postId", "userId");

-- CreateIndex
CREATE INDEX "VexaFeedAction_userId_createdAt_idx" ON "VexaFeedAction"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaPost" ADD CONSTRAINT "VexaPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostReaction" ADD CONSTRAINT "VexaPostReaction_postId_fkey" FOREIGN KEY ("postId") REFERENCES "VexaPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostReaction" ADD CONSTRAINT "VexaPostReaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostComment" ADD CONSTRAINT "VexaPostComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "VexaPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostComment" ADD CONSTRAINT "VexaPostComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostComment" ADD CONSTRAINT "VexaPostComment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "VexaPostComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostSave" ADD CONSTRAINT "VexaPostSave_postId_fkey" FOREIGN KEY ("postId") REFERENCES "VexaPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostSave" ADD CONSTRAINT "VexaPostSave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostReport" ADD CONSTRAINT "VexaPostReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "VexaPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaPostReport" ADD CONSTRAINT "VexaPostReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaFeedAction" ADD CONSTRAINT "VexaFeedAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
