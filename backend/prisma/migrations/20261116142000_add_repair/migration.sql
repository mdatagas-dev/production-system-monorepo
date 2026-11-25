CREATE TABLE "repair" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "country" VARCHAR(255),
    "orgcode" VARCHAR(255),
    "batch" VARCHAR(255),
    "collectdate" DATE,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "po_number" VARCHAR(255),
    "model" VARCHAR(255),
    "barcode" VARCHAR(255),
    "defectcode" VARCHAR(255),
    "itemcode" VARCHAR(255),
    "boardcode" VARCHAR(255),
    "defectreason" VARCHAR(255),
    "changeflag" VARCHAR(255),
    CONSTRAINT "repair_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "idx_repair_batch" ON "repair"("batch");
CREATE INDEX "repair_model" ON "repair"("model");
CREATE INDEX "repair_po_number" ON "repair"("po_number");
