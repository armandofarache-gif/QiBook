-- Appointment domain (Phase 4).

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM (
    'pending',
    'confirmed',
    'awaiting_confirmation',
    'rescheduled',
    'cancelled_by_patient',
    'cancelled_by_admin',
    'completed',
    'no_show'
);

-- CreateEnum
CREATE TYPE "AppointmentSource" AS ENUM ('patient_app', 'admin', 'waiting_list', 'import');

-- AlterTable: clinic booking policy (spec §10-§12)
ALTER TABLE "clinic_settings"
    ADD COLUMN "min_booking_lead_minutes" INTEGER NOT NULL DEFAULT 120,
    ADD COLUMN "max_advance_days" INTEGER NOT NULL DEFAULT 60,
    ADD COLUMN "min_cancel_hours" INTEGER NOT NULL DEFAULT 24,
    ADD COLUMN "min_reschedule_hours" INTEGER NOT NULL DEFAULT 24,
    ADD COLUMN "slot_interval_minutes" INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE "appointments" (
    "id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "practitioner_id" TEXT NOT NULL,
    "treatment_type_id" TEXT NOT NULL,
    "location_id" TEXT,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "block_start_at" TIMESTAMP(3) NOT NULL,
    "block_end_at" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jerusalem',
    "status" "AppointmentStatus" NOT NULL DEFAULT 'pending',
    "source" "AppointmentSource" NOT NULL DEFAULT 'patient_app',
    "created_by" TEXT,
    "operational_note" TEXT,
    "cancellation_reason_code" TEXT,
    "cancellation_reason" TEXT,
    "external_calendar_event_id" TEXT,
    "attendance_confirmed_at" TIMESTAMP(3),
    "previous_start_at" TIMESTAMP(3),
    "previous_end_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "cancelled_at" TIMESTAMP(3),

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointments_practitioner_id_start_at_idx" ON "appointments"("practitioner_id", "start_at");

-- CreateIndex
CREATE INDEX "appointments_patient_id_start_at_idx" ON "appointments"("patient_id", "start_at");

-- CreateIndex
CREATE INDEX "appointments_status_idx" ON "appointments"("status");

-- CreateTable
CREATE TABLE "appointment_history" (
    "id" TEXT NOT NULL,
    "appointment_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "performed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointment_history_appointment_id_idx" ON "appointment_history"("appointment_id");

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "status_code" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_key_user_id_method_path_key" ON "idempotency_keys"("key", "user_id", "method", "path");

-- CreateIndex
CREATE INDEX "idempotency_keys_expires_at_idx" ON "idempotency_keys"("expires_at");

-- AddForeignKey
ALTER TABLE "appointment_history"
    ADD CONSTRAINT "appointment_history_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Database-level overlap protection (spec §8.4). Prevents two active
-- appointments for the same practitioner from having overlapping blocking
-- windows (start/end including buffers). Assumes max_concurrent = 1 (the default
-- for this clinic); application logic additionally honors higher concurrency.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "appointments"
    ADD CONSTRAINT "appointments_no_overlap"
    EXCLUDE USING gist (
        "practitioner_id" WITH =,
        tsrange("block_start_at", "block_end_at") WITH &&
    )
    WHERE ("status" IN ('pending', 'confirmed', 'awaiting_confirmation', 'rescheduled'));
