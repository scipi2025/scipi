-- AlterTable
ALTER TABLE "users" ADD COLUMN     "country" TEXT,
ADD COLUMN     "healthProfessional" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isMember" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "memberType" TEXT,
ADD COLUMN     "memberUntil" TIMESTAMP(3),
ADD COLUMN     "specialty" TEXT,
ADD COLUMN     "specialtyOther" TEXT,
ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "platform_resources" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "titleRo" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "descriptionRo" TEXT,
    "descriptionEn" TEXT,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "durationSeconds" INTEGER,
    "storageKey" TEXT NOT NULL,
    "uploadId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'uploading',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_resources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_resources_storageKey_key" ON "platform_resources"("storageKey");

-- CreateIndex
CREATE INDEX "platform_resources_kind_status_published_idx" ON "platform_resources"("kind", "status", "published");

-- CreateIndex
CREATE INDEX "users_isMember_idx" ON "users"("isMember");
