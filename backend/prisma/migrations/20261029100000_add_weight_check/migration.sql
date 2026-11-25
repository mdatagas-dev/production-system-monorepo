CREATE TABLE "weight_check" (
    "id" UUID PRIMARY KEY,
    "id_regist" UUID NOT NULL REFERENCES "registscan"("id") ON DELETE RESTRICT,
    "operator_id" VARCHAR(255) NOT NULL,
    "model" VARCHAR(255) NOT NULL,
    "unit_type" VARCHAR(10),
    "station" VARCHAR(255) NOT NULL,
    "scale" VARCHAR(50) NOT NULL DEFAULT 'TBS-15CC',
    "spec_revision" VARCHAR(80) NOT NULL,
    "min_kg" DECIMAL(8,4) NOT NULL,
    "max_kg" DECIMAL(8,4) NOT NULL,
    "measured_kg" DECIMAL(8,4) NOT NULL,
    "raw" VARCHAR(64) NOT NULL,
    "verdict" VARCHAR(4) NOT NULL CHECK ("verdict" IN ('PASS', 'FAIL')),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scan_id" UUID,
    "sn" VARCHAR(255),
    CHECK (("scan_id" IS NULL) = ("sn" IS NULL)),
    CHECK ("scan_id" IS NULL OR "verdict" = 'PASS')
);
CREATE UNIQUE INDEX "weight_check_scan_id_key" ON "weight_check"("scan_id");
CREATE INDEX "weight_check_id_regist_created_at_idx" ON "weight_check"("id_regist", "created_at");
