-- Identitas unit (IDU/ODU) dipindah keluar dari string model.
-- Sebelumnya registscan.model menyimpan "AN05CDG (IDU)" dan kode mengambil
-- model dasar dengan memotong 5 karakter terakhir. Sekarang model menyimpan
-- model dasar ("AN05CDG") dan tipe unit disimpan di kolomnya sendiri.

-- AlterTable
ALTER TABLE "registscan" ADD COLUMN "unit_type" VARCHAR(10);

-- AlterTable
ALTER TABLE "model" ADD COLUMN "unit_type" VARCHAR(10);

-- Backfill untuk database yang SUDAH berisi data lama (format "AN05CDG (IDU)").
-- Sengaja tidak dijalankan otomatis: format string lama harus dipastikan dulu
-- supaya tidak salah menulis ulang data produksi. Kalau database masih kosong,
-- blok ini bisa diabaikan.
--
-- UPDATE "registscan"
-- SET "unit_type" = UPPER(substring("model" from '\(([A-Za-z]+)\)\s*$')),
--     "model"     = BTRIM(regexp_replace("model", '\s*\([A-Za-z]+\)\s*$', ''))
-- WHERE "model" ~ '\([A-Za-z]+\)\s*$';
--
-- UPDATE "model"
-- SET "unit_type" = UPPER(substring("model" from '\(([A-Za-z]+)\)\s*$')),
--     "model"     = BTRIM(regexp_replace("model", '\s*\([A-Za-z]+\)\s*$', ''))
-- WHERE "model" ~ '\([A-Za-z]+\)\s*$';

-- Catatan: `unit_type` sengaja nullable supaya migration ini aman dijalankan pada
-- tabel yang sudah berisi baris. Keharusan mengisinya divalidasi di API layer.
