CREATE TABLE "ProfileCv" (
    "userId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "document" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProfileCv_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "ProfileCv_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ApplicationCv" (
    "userId" TEXT NOT NULL,
    "jobId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "document" BYTEA NOT NULL,
    CONSTRAINT "ApplicationCv_pkey" PRIMARY KEY ("userId", "jobId"),
    CONSTRAINT "ApplicationCv_userId_jobId_fkey" FOREIGN KEY ("userId", "jobId") REFERENCES "JobApplication"("userId", "jobId") ON DELETE CASCADE ON UPDATE CASCADE
);
