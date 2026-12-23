// Seed master `line`.
//
// 10 baris AC (IDU/ODU) dulu ditulis hardcoded di src/routes/rdps.js:
//
//   checkMissedScan("LINE IDU ASSY INPUT");
//   checkMissedScan("LINE IDU ASSY OUTPUT");
//   ...
//
// Sekarang daftar stasiun diambil dari tabel `line` (lihat checkMissedScan di
// src/routes/rdps.js), jadi baris-baris ini harus ada di database supaya
// pengaturan line di halaman Line/Dashboard langsung sesuai kondisi pabrik.
//
// Sisanya tambahan: PACKING OUTPUT untuk AC dan rangkaian line Washing Machine
// (WM tidak punya pembagian IDU/ODU, sama seperti kategori WASHING MACHINE
// yang unit_type-nya kosong). Line PACKING OUTPUT wajib ada, karena validasi
// "unit terlewat scan" hanya berjalan di stasiun yang namanya memuat
// "PACKING OUTPUT" (lihat PACKING_OUTPUT_PATTERNS di .env).
//
// Jalankan:
//   npx prisma db seed        (atau: npm run seed)
//
// Idempotent: line yang sudah ada dilewati, jadi aman dijalankan berulang
// (mis. setiap kali deploy). Tabel `line` tidak punya unique constraint —
// hanya index biasa — jadi pengecekan memakai findFirst, sama seperti
// POST /line/post.

const bcrypt = require("bcrypt");
const prisma = require("../lib/prisma");

// Rangkaian AC per tipe unit: ASSY -> TESTING -> PACKING, masing-masing INPUT
// dan OUTPUT. Rangkaian WM di bawahnya tidak punya TESTING dan punya ASSY PCB.
//
// Daftar ini hanya master data: yang divalidasi saat scan adalah stasiun yang
// benar-benar terdaftar di batch (lihat checkMissedScan di src/routes/rdps.js),
// jadi rangkaian boleh berbeda antar model. PACKING OUTPUT adalah stasiun
// terakhir tempat validasi itu dijalankan.
const STATION_LINES = [
  "LINE IDU ASSY INPUT",
  "LINE IDU ASSY OUTPUT",
  "LINE ODU ASSY INPUT",
  "LINE ODU ASSY OUTPUT",
  "LINE IDU TESTING INPUT",
  "LINE IDU TESTING OUTPUT",
  "LINE ODU TESTING INPUT",
  "LINE ODU TESTING OUTPUT",
  "LINE ODU REFRIGERANT",
  "LINE IDU PACKING INPUT",
  "LINE ODU PACKING INPUT",
  "LINE IDU PACKING OUTPUT",
  "LINE ODU PACKING OUTPUT",

  // Washing Machine: satu rangkaian untuk semua unit (tanpa IDU/ODU)
  "LINE WM ASSY INPUT",
  "LINE WM ASSY PCB",
  "LINE WM PACKING INPUT",
  "LINE WM PACKING OUTPUT",
];

// Sama dengan logika di src/routes/rdps.js: validasi "unit terlewat scan"
// hanya berjalan kalau line packing OUTPUT ada. Dipakai di bawah hanya untuk
// peringatan, bukan untuk mengubah data.
const packingOutputPatterns = (
  process.env.PACKING_OUTPUT_PATTERNS || "PACKING OUTPUT"
)
  .split(",")
  .map((pattern) => pattern.trim().toUpperCase())
  .filter(Boolean);

async function main() {
  const created = [];
  const skipped = [];

  for (const line of STATION_LINES) {
    const existing = await prisma.line.findFirst({ where: { line } });
    if (existing) {
      skipped.push(line);
      continue;
    }

    await prisma.line.create({ data: { line } });
    created.push(line);
  }

  console.log(
    `Seed line selesai: ${created.length} dibuat, ${skipped.length} sudah ada.`,
  );
  created.forEach((line) => console.log(`  + ${line}`));
  skipped.forEach((line) => console.log(`  = ${line} (dilewati)`));

  // Pengaman: validasi unit-terlewat-scan hanya aktif di stasiun packing
  // output, jadi kalau barisnya hilang dari daftar (atau pola di .env tidak
  // cocok dengan nama line di pabrik) seluruh validasi itu diam-diam mati.
  // Ini peringatan, bukan perubahan data.
  const hasPackingOutput = STATION_LINES.some((line) =>
    packingOutputPatterns.some((pattern) => line.includes(pattern)),
  );

  if (!hasPackingOutput) {
    console.warn(
      "\nPERINGATAN: tidak ada line packing output di daftar ini, jadi validasi " +
        '"unit terlewat scan" TIDAK akan berjalan (tanpa error apa pun).\n' +
        `Pola yang dicari sekarang: ${packingOutputPatterns.join(", ")} ` +
        "(env PACKING_OUTPUT_PATTERNS).\n" +
        "Samakan nama line packing output di STATION_LINES (prisma/seed.js) " +
        "dengan nama line di pabrik, lalu jalankan seed ini lagi.",
    );
  } else {
    console.log(
      `\nValidasi "unit terlewat scan" aktif di stasiun: ${STATION_LINES.filter(
        (line) =>
          packingOutputPatterns.some((pattern) => line.includes(pattern)),
      ).join(", ")}`,
    );
  }

  // Bootstrap admin bersifat opsional. Password tidak pernah ditulis di
  // repository: berikan hanya saat menjalankan seed lewat environment.
  const username = (process.env.SEED_ADMIN_USERNAME || "").trim();
  const password = process.env.SEED_ADMIN_PASSWORD || "";

  if (!username && !password) {
    console.log("\nSeed admin dilewati: SEED_ADMIN_USERNAME/PASSWORD belum diisi.");
    return;
  }

  if (!username || !password) {
    throw new Error(
      "SEED_ADMIN_USERNAME dan SEED_ADMIN_PASSWORD harus diisi bersama.",
    );
  }

  const existingAdmin = await prisma.users.findFirst({
    where: { username },
  });

  if (existingAdmin) {
    console.log(`Seed admin dilewati: user ${username} sudah ada.`);
    return;
  }

  await prisma.users.create({
    data: {
      username,
      hash: await bcrypt.hash(password, 10),
      password,
      email: (process.env.SEED_ADMIN_EMAIL || "").trim() || null,
      roleuser: "superuser",
      departement: (process.env.SEED_ADMIN_DEPARTEMENT || "IT").trim(),
      section: (process.env.SEED_ADMIN_SECTION || "IT").trim() || null,
    },
  });

  console.log(`Seed admin selesai: user ${username} dibuat sebagai superuser.`);
}

main()
  .catch((error) => {
    console.error("Seed line gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
