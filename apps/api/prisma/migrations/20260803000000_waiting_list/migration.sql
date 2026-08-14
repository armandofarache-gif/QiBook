-- Waiting list (Phase 5 backend, spec §13).

-- CreateEnum
CREATE TYPE "WaitingListStatus" AS ENUM ('active', 'fulfilled', 'cancelled');

-- CreateEnum
CREATE TYPE "WaitingOfferStatus" AS ENUM ('pending', 'accepted', 'declined', 'expired');

-- CreateTable
CREATE TABLE "waiting_list_entries" (
    "id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "treatment_type_id" TEXT NOT NULL,
    "practitioner_id" TEXT,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "days_of_week" INTEGER[],
    "time_ranges" JSONB NOT NULL,
    "status" "WaitingListStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "fulfilled_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),

    CONSTRAINT "waiting_list_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waiting_list_offers" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "practitioner_id" TEXT NOT NULL,
    "treatment_type_id" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "status" "WaitingOfferStatus" NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_at" TIMESTAMP(3),
    "appointment_id" TEXT,

    CONSTRAINT "waiting_list_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "waiting_list_entries_patient_id_status_idx" ON "waiting_list_entries"("patient_id", "status");

-- CreateIndex
CREATE INDEX "waiting_list_entries_treatment_type_id_status_idx" ON "waiting_list_entries"("treatment_type_id", "status");

-- CreateIndex
CREATE INDEX "waiting_list_offers_patient_id_status_idx" ON "waiting_list_offers"("patient_id", "status");

-- CreateIndex
CREATE INDEX "waiting_list_offers_status_expires_at_idx" ON "waiting_list_offers"("status", "expires_at");

-- AddForeignKey
ALTER TABLE "waiting_list_offers" ADD CONSTRAINT "waiting_list_offers_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "waiting_list_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
