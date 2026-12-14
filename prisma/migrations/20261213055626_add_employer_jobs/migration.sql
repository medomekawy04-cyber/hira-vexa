-- CreateEnum
CREATE TYPE "EmployerJobStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');

-- CreateTable
CREATE TABLE "EmployerJob" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "governorate" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "workType" TEXT NOT NULL,
    "salaryMin" INTEGER,
    "salaryMax" INTEGER,
    "vacancies" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT NOT NULL,
    "requirements" TEXT NOT NULL,
    "workHours" TEXT,
    "daysOff" TEXT,
    "status" "EmployerJobStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "publicationMonth" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployerJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmployerJob_employerId_publicationMonth_idx" ON "EmployerJob"("employerId", "publicationMonth");

-- CreateIndex
CREATE INDEX "EmployerJob_employerId_updatedAt_idx" ON "EmployerJob"("employerId", "updatedAt");

-- CreateIndex
CREATE INDEX "EmployerJob_status_publishedAt_idx" ON "EmployerJob"("status", "publishedAt");

-- AddForeignKey
ALTER TABLE "EmployerJob" ADD CONSTRAINT "EmployerJob_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
