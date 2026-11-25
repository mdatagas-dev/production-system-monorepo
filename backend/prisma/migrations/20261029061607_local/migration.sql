-- AlterTable
ALTER TABLE "bomlist" ALTER COLUMN "timestamps" SET DEFAULT date_trunc('second', timezone('Asia/Jakarta'::text, CURRENT_TIMESTAMP));

-- AlterTable
ALTER TABLE "recordscan" ALTER COLUMN "timestamps" SET DEFAULT date_trunc('second', timezone('Asia/Jakarta'::text, CURRENT_TIMESTAMP));

-- AlterTable
ALTER TABLE "registscan" ALTER COLUMN "timestamps" SET DEFAULT date_trunc('second', timezone('Asia/Jakarta'::text, CURRENT_TIMESTAMP));
