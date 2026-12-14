-- AlterTable
ALTER TABLE "User" ADD COLUMN     "chatLastSeenAt" TIMESTAMP(3),
ADD COLUMN     "chatPresenceVisible" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "VexaMessage" ADD COLUMN     "deliveredAt" TIMESTAMP(3);
