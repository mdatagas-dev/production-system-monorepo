-- A consumed check links to a scan by UUID even when the registration has no unit SN.
ALTER TABLE "weight_check"
  DROP CONSTRAINT "weight_check_check",
  ADD CONSTRAINT "weight_check_sn_requires_scan" CHECK ("sn" IS NULL OR "scan_id" IS NOT NULL);
