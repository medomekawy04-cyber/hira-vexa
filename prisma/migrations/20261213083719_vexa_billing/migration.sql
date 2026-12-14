-- CreateEnum
CREATE TYPE "VexaBillingSku" AS ENUM ('SEEKER_VIP', 'BUSINESS_PRO', 'EXTRA_JOB');

-- CreateEnum
CREATE TYPE "VexaBillingStatus" AS ENUM ('TEST_COMPLETED', 'PENDING', 'PAID', 'FAILED', 'CANCELED');

-- CreateTable
CREATE TABLE "VexaBillingOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "sku" "VexaBillingSku" NOT NULL,
    "status" "VexaBillingStatus" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "consumedJobId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaBillingOrder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VexaBillingOrder_consumedJobId_key" ON "VexaBillingOrder"("consumedJobId");

-- CreateIndex
CREATE INDEX "VexaBillingOrder_userId_sku_status_endsAt_idx" ON "VexaBillingOrder"("userId", "sku", "status", "endsAt");

-- CreateIndex
CREATE INDEX "VexaBillingOrder_userId_sku_status_consumedAt_idx" ON "VexaBillingOrder"("userId", "sku", "status", "consumedAt");

-- CreateIndex
CREATE INDEX "VexaBillingOrder_userId_createdAt_idx" ON "VexaBillingOrder"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VexaBillingOrder_userId_requestId_key" ON "VexaBillingOrder"("userId", "requestId");

-- AddForeignKey
ALTER TABLE "VexaBillingOrder" ADD CONSTRAINT "VexaBillingOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
