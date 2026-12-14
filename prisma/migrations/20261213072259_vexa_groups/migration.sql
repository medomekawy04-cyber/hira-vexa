-- CreateEnum
CREATE TYPE "VexaGroupRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "VexaGroupStatus" AS ENUM ('PENDING', 'INVITED', 'ACTIVE', 'BANNED');

-- CreateTable
CREATE TABLE "VexaGroup" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "governorate" TEXT NOT NULL,
    "rules" TEXT NOT NULL DEFAULT '',
    "isPrivate" BOOLEAN NOT NULL DEFAULT true,
    "cover" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaGroupMember" (
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "VexaGroupRole" NOT NULL DEFAULT 'MEMBER',
    "status" "VexaGroupStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaGroupMember_pkey" PRIMARY KEY ("groupId","userId")
);

-- CreateTable
CREATE TABLE "VexaGroupPost" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "image" BYTEA,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaGroupPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaGroupComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaGroupComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaGroupReport" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "targetKey" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "VexaGroupReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaGroupAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaGroupAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VexaGroup_ownerId_idx" ON "VexaGroup"("ownerId");

-- CreateIndex
CREATE INDEX "VexaGroup_category_governorate_idx" ON "VexaGroup"("category", "governorate");

-- CreateIndex
CREATE INDEX "VexaGroup_createdAt_id_idx" ON "VexaGroup"("createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaGroupMember_userId_status_idx" ON "VexaGroupMember"("userId", "status");

-- CreateIndex
CREATE INDEX "VexaGroupMember_groupId_status_idx" ON "VexaGroupMember"("groupId", "status");

-- CreateIndex
CREATE INDEX "VexaGroupPost_groupId_pinned_createdAt_id_idx" ON "VexaGroupPost"("groupId", "pinned", "createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaGroupPost_authorId_idx" ON "VexaGroupPost"("authorId");

-- CreateIndex
CREATE INDEX "VexaGroupComment_postId_createdAt_id_idx" ON "VexaGroupComment"("postId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaGroupComment_userId_idx" ON "VexaGroupComment"("userId");

-- CreateIndex
CREATE INDEX "VexaGroupReport_reviewedAt_createdAt_idx" ON "VexaGroupReport"("reviewedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaGroupReport_groupId_reporterId_targetKey_key" ON "VexaGroupReport"("groupId", "reporterId", "targetKey");

-- CreateIndex
CREATE INDEX "VexaGroupAction_userId_createdAt_idx" ON "VexaGroupAction"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaGroup" ADD CONSTRAINT "VexaGroup_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupMember" ADD CONSTRAINT "VexaGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "VexaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupMember" ADD CONSTRAINT "VexaGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupPost" ADD CONSTRAINT "VexaGroupPost_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "VexaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupPost" ADD CONSTRAINT "VexaGroupPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupComment" ADD CONSTRAINT "VexaGroupComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "VexaGroupPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupComment" ADD CONSTRAINT "VexaGroupComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupReport" ADD CONSTRAINT "VexaGroupReport_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "VexaGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupReport" ADD CONSTRAINT "VexaGroupReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaGroupAction" ADD CONSTRAINT "VexaGroupAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
