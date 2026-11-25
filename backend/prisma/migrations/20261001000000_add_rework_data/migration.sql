ALTER TABLE "registscan" ADD COLUMN "is_rework" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "rework_data" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "id_regist" VARCHAR(255),
  "sn_carton" VARCHAR(255),
  "pcb_idu" VARCHAR(255),
  "pcb_odu" VARCHAR(255),
  "pcb_wm" VARCHAR(255),
  "frame_pcb" VARCHAR(255),
  "sn_motor" VARCHAR(255),
  "sn_accessories" VARCHAR(255),
  "sn" VARCHAR(255),
  "timestamps" TIMESTAMP(0) DEFAULT date_trunc('second', timezone('Asia/Jakarta', CURRENT_TIMESTAMP)),
  CONSTRAINT "rework_data_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "idx_rework_data_id_regist" ON "rework_data"("id_regist");
CREATE UNIQUE INDEX "rework_data_id_regist_sn_key" ON "rework_data"("id_regist", "sn");
