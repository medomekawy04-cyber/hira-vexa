-- CreateTable
CREATE TABLE "VexaLearnEnrollment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "certificateId" TEXT,
    "certificateName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VexaLearnEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VexaLearnLesson" (
    "enrollmentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3) NOT NULL,
    "passedAt" TIMESTAMP(3),

    CONSTRAINT "VexaLearnLesson_pkey" PRIMARY KEY ("enrollmentId","lessonId")
);

-- CreateIndex
CREATE UNIQUE INDEX "VexaLearnEnrollment_certificateId_key" ON "VexaLearnEnrollment"("certificateId");

-- CreateIndex
CREATE UNIQUE INDEX "VexaLearnEnrollment_userId_courseId_key" ON "VexaLearnEnrollment"("userId", "courseId");

-- AddForeignKey
ALTER TABLE "VexaLearnEnrollment" ADD CONSTRAINT "VexaLearnEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VexaLearnLesson" ADD CONSTRAINT "VexaLearnLesson_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "VexaLearnEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
