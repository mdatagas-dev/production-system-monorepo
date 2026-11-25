ALTER TABLE "bomlist"
  ADD COLUMN "pcb_wm" VARCHAR(255),
  ADD COLUMN "frame_pcb" VARCHAR(255);

ALTER TABLE "recordscan"
  ADD COLUMN "pcb_wm" VARCHAR(255),
  ADD COLUMN "frame_pcb" VARCHAR(255);

ALTER TABLE "registscan"
  ADD COLUMN "pcb_wm" VARCHAR,
  ADD COLUMN "frame_pcb" VARCHAR;

CREATE TABLE "wm_binding" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "id_regist" UUID NOT NULL,
  "pcb_wm" VARCHAR(255) NOT NULL,
  "frame_pcb" VARCHAR(255) NOT NULL,
  "timestamps" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "wm_binding_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "uq_wm_binding_regist_pcb_wm"
  ON "wm_binding"("id_regist", "pcb_wm");

CREATE UNIQUE INDEX "uq_wm_binding_regist_frame_pcb"
  ON "wm_binding"("id_regist", "frame_pcb");

CREATE INDEX "idx_wm_binding_regist_timestamps"
  ON "wm_binding"("id_regist", "timestamps" DESC);

ALTER TABLE "wm_binding"
  ADD CONSTRAINT "wm_binding_id_regist_fkey"
  FOREIGN KEY ("id_regist") REFERENCES "registscan"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
