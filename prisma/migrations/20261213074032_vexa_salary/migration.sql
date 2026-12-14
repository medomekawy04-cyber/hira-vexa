-- CreateEnum
CREATE TYPE "VexaSalaryBasis" AS ENUM ('MONTHLY', 'DAILY', 'HOURLY');

-- CreateEnum
CREATE TYPE "VexaAttendance" AS ENUM ('PRESENT', 'ABSENT', 'LEAVE', 'OFF');

-- CreateTable
CREATE TABLE "VexaSalaryMonth" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "basis" "VexaSalaryBasis" NOT NULL DEFAULT 'MONTHLY',
    "base" INTEGER NOT NULL DEFAULT 0,
    "overtimeRate" INTEGER NOT NULL DEFAULT 0,
    "bonus" INTEGER NOT NULL DEFAULT 0,
    "deduction" INTEGER NOT NULL DEFAULT 0,
    "advance" INTEGER NOT NULL DEFAULT 0,
    "otherExpense" INTEGER NOT NULL DEFAULT 0,
    "savingsGoal" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaSalaryMonth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaSalaryDay" (
    "id" TEXT NOT NULL,
    "monthId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" "VexaAttendance" NOT NULL DEFAULT 'PRESENT',
    "start" TEXT NOT NULL DEFAULT '',
    "end" TEXT NOT NULL DEFAULT '',
    "breakMinutes" INTEGER NOT NULL DEFAULT 0,
    "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "transport" INTEGER NOT NULL DEFAULT 0,
    "food" INTEGER NOT NULL DEFAULT 0,
    "otherExpense" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaSalaryDay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VexaSalaryMonth_userId_month_key" ON "VexaSalaryMonth"("userId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "VexaSalaryDay_monthId_date_key" ON "VexaSalaryDay"("monthId", "date");

-- AddForeignKey
ALTER TABLE "VexaSalaryMonth" ADD CONSTRAINT "VexaSalaryMonth_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaSalaryDay" ADD CONSTRAINT "VexaSalaryDay_monthId_fkey" FOREIGN KEY ("monthId") REFERENCES "VexaSalaryMonth"("id") ON DELETE CASCADE ON UPDATE CASCADE;
