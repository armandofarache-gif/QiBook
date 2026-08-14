-- Patient consents (Phase 5).

-- CreateEnum
CREATE TYPE "ConsentType" AS ENUM (
    'terms',
    'privacy_policy',
    'whatsapp_service',
    'push',
    'service_email',
    'marketing'
);

-- CreateEnum
CREATE TYPE "ConsentStatus" AS ENUM ('granted', 'withdrawn');

-- CreateTable
CREATE TABLE "consents" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "ConsentType" NOT NULL,
    "status" "ConsentStatus" NOT NULL,
    "document_version" TEXT,
    "source" TEXT NOT NULL,
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consents_user_id_type_created_at_idx" ON "consents"("user_id", "type", "created_at");
