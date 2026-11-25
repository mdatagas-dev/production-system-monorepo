ALTER TABLE "bomlist"
  ADD COLUMN "po_number" VARCHAR(255);

CREATE INDEX "idx_bomlist_model_order_po"
  ON "bomlist"("model", "order_number", "po_number");
