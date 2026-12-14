-- CreateEnum
CREATE TYPE "VexaCareerKind" AS ENUM ('EXPERIENCE', 'SKILL', 'GOAL', 'CERTIFICATE', 'ACHIEVEMENT', 'INTERVIEW');

-- CreateTable
CREATE TABLE "VexaCareerEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "VexaCareerKind" NOT NULL,
    "title" TEXT NOT NULL,
    "organization" TEXT NOT NULL DEFAULT '',
    "detail" TEXT NOT NULL DEFAULT '',
    "startDate" TEXT NOT NULL DEFAULT '',
    "endDate" TEXT NOT NULL DEFAULT '',
    "targetDate" TEXT NOT NULL DEFAULT '',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 0,
    "includeInCv" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaCareerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VexaCareerEntry_userId_kind_createdAt_idx" ON "VexaCareerEntry"("userId", "kind", "createdAt");

-- AddForeignKey
ALTER TABLE "VexaCareerEntry" ADD CONSTRAINT "VexaCareerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
