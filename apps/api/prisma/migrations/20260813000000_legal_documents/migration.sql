-- Legal documents (spec §21): versioned, localized terms/privacy referenced by consents.

-- CreateEnum
CREATE TYPE "LegalDocumentType" AS ENUM ('terms', 'privacy_policy');

-- CreateEnum
CREATE TYPE "LegalDocumentStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateTable
CREATE TABLE "legal_documents" (
    "id" TEXT NOT NULL,
    "type" "LegalDocumentType" NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'he',
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "content_format" TEXT NOT NULL DEFAULT 'markdown',
    "status" "LegalDocumentStatus" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(3),
    "effective_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "legal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "legal_documents_type_locale_status_idx" ON "legal_documents"("type", "locale", "status");

-- CreateIndex
CREATE UNIQUE INDEX "legal_documents_type_locale_version_key" ON "legal_documents"("type", "locale", "version");
