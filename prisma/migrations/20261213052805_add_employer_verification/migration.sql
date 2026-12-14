-- AlterEnum
ALTER TYPE "EmployerVerificationStatus" ADD VALUE 'NEEDS_INFO';

-- CreateTable
CREATE TABLE "EmployerVerification" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "encryptedDocument" BYTEA NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewerId" TEXT,
    "reason" TEXT,

    CONSTRAINT "EmployerVerification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmployerVerification_employerId_key" ON "EmployerVerification"("employerId");

-- AddForeignKey
ALTER TABLE "EmployerVerification" ADD CONSTRAINT "EmployerVerification_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
