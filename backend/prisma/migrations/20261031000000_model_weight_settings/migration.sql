ALTER TABLE "model"
  ADD COLUMN "use_scale" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "weight_min_kg" DECIMAL(8,4),
  ADD COLUMN "weight_max_kg" DECIMAL(8,4),
  ADD CONSTRAINT "model_weight_limits_check" CHECK (
    ("weight_min_kg" IS NULL OR "weight_min_kg" BETWEEN 0 AND 15) AND
    ("weight_max_kg" IS NULL OR "weight_max_kg" BETWEEN 0 AND 15) AND
    ("weight_min_kg" IS NULL OR "weight_max_kg" IS NULL OR "weight_min_kg" <= "weight_max_kg") AND
    (NOT "use_scale" OR ("weight_min_kg" IS NOT NULL AND "weight_max_kg" IS NOT NULL))
  );
