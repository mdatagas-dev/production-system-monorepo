-- Keep the legacy model flag for rollback, without letting it govern limits.
BEGIN;
ALTER TABLE "registscan" ADD COLUMN "use_scale" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "model" DROP CONSTRAINT "model_weight_limits_check",
  ADD CONSTRAINT "model_weight_limits_check" CHECK (
    ("weight_min_kg" IS NULL OR "weight_min_kg" BETWEEN 0 AND 15) AND
    ("weight_max_kg" IS NULL OR "weight_max_kg" BETWEEN 0 AND 15) AND
    ("weight_min_kg" IS NULL OR "weight_max_kg" IS NULL OR "weight_min_kg" <= "weight_max_kg")
  );
COMMIT;
