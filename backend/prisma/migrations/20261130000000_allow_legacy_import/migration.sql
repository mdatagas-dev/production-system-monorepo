-- Unknown historical creation times remain NULL; defaults still apply to new rows.
ALTER TABLE "line" ALTER COLUMN "created_at" DROP NOT NULL;
ALTER TABLE "model" ALTER COLUMN "created_at" DROP NOT NULL;
ALTER TABLE "uph" ALTER COLUMN "created_at" DROP NOT NULL;
ALTER TABLE "users" ALTER COLUMN "created_at" DROP NOT NULL;
ALTER TABLE "pin" ALTER COLUMN "created_at" DROP NOT NULL;

ALTER TABLE "weight_check"
  ADD COLUMN "is_legacy" BOOLEAN NOT NULL DEFAULT false,
  ALTER COLUMN "scale" DROP NOT NULL,
  ALTER COLUMN "spec_revision" DROP NOT NULL,
  ALTER COLUMN "min_kg" DROP NOT NULL,
  ALTER COLUMN "max_kg" DROP NOT NULL,
  ALTER COLUMN "raw" DROP NOT NULL,
  ALTER COLUMN "verdict" DROP NOT NULL,
  ALTER COLUMN "created_at" DROP NOT NULL;

-- Historical weights cannot act as new PASS confirmations. New measurements
-- must continue to include all the evidence required before this migration.
ALTER TABLE "weight_check" ADD CONSTRAINT "weight_check_legacy_evidence_check" CHECK (
  ("is_legacy" AND "scan_id" IS NOT NULL AND "verdict" IS NULL
    AND "scale" IS NULL AND "spec_revision" IS NULL
    AND "min_kg" IS NULL AND "max_kg" IS NULL AND "raw" IS NULL)
  OR
  (NOT "is_legacy" AND "scale" IS NOT NULL AND "spec_revision" IS NOT NULL
    AND "min_kg" IS NOT NULL AND "max_kg" IS NOT NULL
    AND "raw" IS NOT NULL AND "verdict" IS NOT NULL AND "created_at" IS NOT NULL)
);
