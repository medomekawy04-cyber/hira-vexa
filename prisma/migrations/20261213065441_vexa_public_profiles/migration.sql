-- CreateTable
CREATE TABLE "VexaPublicProfile" (
    "userId" TEXT NOT NULL,
    "headline" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "credentials" TEXT NOT NULL DEFAULT '',
    "experience" TEXT NOT NULL DEFAULT '',
    "branches" TEXT NOT NULL DEFAULT '',
    "website" TEXT NOT NULL DEFAULT '',
    "openToWork" BOOLEAN NOT NULL DEFAULT false,
    "showAvatar" BOOLEAN NOT NULL DEFAULT false,
    "cover" BYTEA,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VexaPublicProfile_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "VexaPublicProfile" ADD CONSTRAINT "VexaPublicProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
