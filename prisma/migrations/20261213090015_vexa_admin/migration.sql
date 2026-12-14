-- CreateTable
CREATE TABLE "VexaAdminAudit" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaAdminAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VexaAdminAudit_createdAt_id_idx" ON "VexaAdminAudit"("createdAt", "id");

-- CreateIndex
CREATE INDEX "VexaAdminAudit_adminId_createdAt_idx" ON "VexaAdminAudit"("adminId", "createdAt");

-- CreateIndex
CREATE INDEX "VexaAdminAudit_targetId_createdAt_idx" ON "VexaAdminAudit"("targetId", "createdAt");
