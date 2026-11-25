-- Truncate, rather than round, existing Jakarta wall-clock timestamps.
ALTER TABLE "bomlist"
  ALTER COLUMN "timestamps" DROP DEFAULT,
  ALTER COLUMN "timestamps" TYPE TIMESTAMP(0) WITHOUT TIME ZONE
    USING date_trunc('second', "timestamps"),
  ALTER COLUMN "timestamps" SET DEFAULT date_trunc('second', timezone('Asia/Jakarta', CURRENT_TIMESTAMP));

ALTER TABLE "recordscan"
  ALTER COLUMN "timestamps" DROP DEFAULT,
  ALTER COLUMN "timestamps" TYPE TIMESTAMP(0) WITHOUT TIME ZONE
    USING date_trunc('second', "timestamps"),
  ALTER COLUMN "timestamps" SET DEFAULT date_trunc('second', timezone('Asia/Jakarta', CURRENT_TIMESTAMP));

ALTER TABLE "registscan"
  ALTER COLUMN "timestamps" DROP DEFAULT,
  ALTER COLUMN "timestamps" TYPE TIMESTAMP(0) WITHOUT TIME ZONE
    USING date_trunc('second', "timestamps"),
  ALTER COLUMN "timestamps" SET DEFAULT date_trunc('second', timezone('Asia/Jakarta', CURRENT_TIMESTAMP));
