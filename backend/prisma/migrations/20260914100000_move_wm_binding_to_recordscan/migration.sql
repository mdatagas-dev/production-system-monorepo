-- Pindahkan data binding lama ke tabel scan umum sebelum tabel khusus dihapus.
INSERT INTO "recordscan" ("id_regist", "pcb_wm", "frame_pcb", "timestamps")
SELECT "id_regist"::text, "pcb_wm", "frame_pcb", "timestamps"
FROM "wm_binding";

CREATE INDEX "idx_recordscan_pcb_wm"
  ON "recordscan"("pcb_wm");

CREATE INDEX "idx_recordscan_frame_pcb"
  ON "recordscan"("frame_pcb");

DROP TABLE "wm_binding";
