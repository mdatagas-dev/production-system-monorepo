-- Keep the currently displayed Asia/Jakarta clock values while dropping the
-- timezone suffix from the stored type.
ALTER TABLE "bomlist"
  ALTER COLUMN "timestamps" DROP DEFAULT,
  ALTER COLUMN "timestamps" TYPE TIMESTAMP(6) WITHOUT TIME ZONE
    USING "timestamps" AT TIME ZONE 'Asia/Jakarta',
  ALTER COLUMN "timestamps" SET DEFAULT timezone('Asia/Jakarta', CURRENT_TIMESTAMP);

ALTER TABLE "recordscan"
  ALTER COLUMN "timestamps" DROP DEFAULT,
  ALTER COLUMN "timestamps" TYPE TIMESTAMP(6) WITHOUT TIME ZONE
    USING "timestamps" AT TIME ZONE 'Asia/Jakarta',
  ALTER COLUMN "timestamps" SET DEFAULT timezone('Asia/Jakarta', CURRENT_TIMESTAMP);

ALTER TABLE "registscan"
  ALTER COLUMN "timestamps" DROP DEFAULT,
  ALTER COLUMN "timestamps" TYPE TIMESTAMP(6) WITHOUT TIME ZONE
    USING "timestamps" AT TIME ZONE 'Asia/Jakarta',
  ALTER COLUMN "timestamps" SET DEFAULT timezone('Asia/Jakarta', CURRENT_TIMESTAMP);
