BEGIN;

ALTER TABLE "User" ALTER COLUMN "socialDiscoverable" SET DEFAULT true;

CREATE TABLE "VexaNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VexaNotification_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "VexaNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "User_isActive_role_idx" ON "User"("isActive", "role");
CREATE INDEX "User_socialDiscoverable_socialPrivate_idx" ON "User"("socialDiscoverable", "socialPrivate");
CREATE INDEX "VexaNotification_userId_readAt_createdAt_idx" ON "VexaNotification"("userId", "readAt", "createdAt");

COMMIT;
