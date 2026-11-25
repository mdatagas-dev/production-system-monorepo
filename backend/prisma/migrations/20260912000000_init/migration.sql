-- Baseline migration, generated with:
--   npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script
--
-- The recordscan trigram index below needs pg_trgm. Prisma only manages
-- extensions when the `postgresqlExtensions` preview feature is enabled, so the
-- extension is created here to keep `prisma migrate deploy` self-sufficient on a
-- fresh database. pg_trgm is a trusted extension on PostgreSQL 13+, which means
-- the database owner can create it without superuser rights.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "bomlist" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sn_carton" VARCHAR(255),
    "pcb_idu" VARCHAR(255),
    "pcb_odu" VARCHAR(255),
    "sn_motor" VARCHAR(255),
    "sn_accessories" VARCHAR(255),
    "order_number" VARCHAR(255),
    "sn" VARCHAR(255),
    "timestamps" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "model" VARCHAR(255),

    CONSTRAINT "bomlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recordscan" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "id_regist" VARCHAR(255),
    "sn_carton" VARCHAR(255),
    "pcb_idu" VARCHAR(255),
    "pcb_odu" VARCHAR(255),
    "sn_motor" VARCHAR(255),
    "sn_accessories" VARCHAR(255),
    "sn" VARCHAR(255),
    "timestamps" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recordscan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registscan" (
    "timestamps" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "model" VARCHAR(255) NOT NULL,
    "order_number" VARCHAR(255) NOT NULL,
    "subline" VARCHAR(255) NOT NULL,
    "userid" VARCHAR(255) NOT NULL,
    "shift" VARCHAR(255),
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sn" VARCHAR,
    "sn_carton" VARCHAR,
    "pcb_idu" VARCHAR,
    "pcb_odu" VARCHAR,
    "sn_motor" VARCHAR,
    "sn_accessories" VARCHAR,
    "plan" INTEGER,
    "po_number" VARCHAR(255),

    CONSTRAINT "registscan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "line" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "line" VARCHAR(255),

    CONSTRAINT "line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "model" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "brand" VARCHAR(255),
    "model" VARCHAR(255),
    "pk" DECIMAL,
    "linkimage" VARCHAR(255),
    "product" VARCHAR,

    CONSTRAINT "model_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uph" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "model" UUID,
    "line" UUID,
    "uph" INTEGER,

    CONSTRAINT "uph_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "username" VARCHAR(255) NOT NULL,
    "hash" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255),
    "roleuser" VARCHAR(255) NOT NULL,
    "departement" VARCHAR(255) NOT NULL,
    "section" VARCHAR(255),
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pin" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pin" INTEGER,
    "date" DATE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_bomlist_model_order_number" ON "bomlist"("model", "order_number");

-- CreateIndex
CREATE INDEX "idx_recordscan_id_regist_trgm" ON "recordscan" USING GIN ("id_regist" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "idx_recordscan_pcb_idu" ON "recordscan"("pcb_idu");

-- CreateIndex
CREATE INDEX "idx_recordscan_sn" ON "recordscan"("sn");

-- CreateIndex
CREATE INDEX "idx_recordscan_sn_accessories" ON "recordscan"("sn_accessories");

-- CreateIndex
CREATE INDEX "idx_recordscan_pcb_odu" ON "recordscan"("pcb_odu");

-- CreateIndex
CREATE INDEX "idx_recordscan_sn_carton" ON "recordscan"("sn_carton");

-- CreateIndex
CREATE INDEX "idx_recordscan_sn_motor" ON "recordscan"("sn_motor");

-- CreateIndex
CREATE INDEX "idx_recordscan_timestamps" ON "recordscan"("timestamps");

-- CreateIndex
CREATE INDEX "idx_registscan_userid_timestamps" ON "registscan"("userid", "timestamps" DESC);

-- CreateIndex
CREATE INDEX "idx_registscan_timestamps" ON "registscan"("timestamps");

-- CreateIndex
CREATE INDEX "idx_registscan_model_order_po" ON "registscan"("model", "order_number", "po_number");

-- CreateIndex
CREATE INDEX "idx_registscan_subline" ON "registscan"("subline");

-- CreateIndex
CREATE INDEX "idx_line_line" ON "line"("line");

-- CreateIndex
CREATE INDEX "idx_model_model" ON "model"("model");

-- CreateIndex
CREATE INDEX "idx_users_username" ON "users"("username");

-- CreateIndex
CREATE INDEX "idx_pin_date" ON "pin"("date");

-- AddForeignKey
ALTER TABLE "uph" ADD CONSTRAINT "uph_line_fkey" FOREIGN KEY ("line") REFERENCES "line"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "uph" ADD CONSTRAINT "uph_model_fkey" FOREIGN KEY ("model") REFERENCES "model"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

