/*
  Warnings:

  - A unique constraint covering the columns `[publicId]` on the table `EmployerJob` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "EmployerJob" ADD COLUMN     "publicId" SERIAL NOT NULL;

-- AlterTable
ALTER TABLE "JobApplication" ADD COLUMN     "employerJobId" TEXT,
ADD COLUMN     "interviewAt" TIMESTAMP(3),
ADD COLUMN     "interviewNote" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "EmployerJob_publicId_key" ON "EmployerJob"("publicId");

-- CreateIndex
CREATE INDEX "JobApplication_employerJobId_status_idx" ON "JobApplication"("employerJobId", "status");

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_employerJobId_fkey" FOREIGN KEY ("employerJobId") REFERENCES "EmployerJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
