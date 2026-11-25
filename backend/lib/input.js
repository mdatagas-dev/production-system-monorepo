// Normalisasi & validasi input request.

// Kategori produk, disimpan di kolom `model.product` (nama kolom lama, isinya
// sekarang kategori). Tiap kategori menentukan unit_type yang sah.
//
//   AC              -> IDU / ODU / CASSETTE / PORTABLE
//   WASHING MACHINE -> tidak ada pembagian unit, unit_type disimpan NULL
//
// unit_type sengaja divalidasi terhadap kategori, bukan terhadap daftar global,
// supaya model washing machine tidak bisa dibuat dengan unit_type "IDU".
const CATEGORIES = {
  AC: ["IDU", "ODU", "CASSETTE", "PORTABLE"],
  "WASHING MACHINE": [],
};

const CATEGORY_NAMES = Object.keys(CATEGORIES);

const normalizeCategory = (value) => String(value ?? "").trim().toUpperCase();

const isValidCategory = (value) =>
  Object.prototype.hasOwnProperty.call(CATEGORIES, normalizeCategory(value));

const normalizeUnitType = (value) => String(value ?? "").trim().toUpperCase();

const unitTypesFor = (category) => CATEGORIES[normalizeCategory(category)] ?? [];

// Tentukan unit_type final dari kategori + input, sekaligus validasinya.
// Mengembalikan { unitType } kalau sah, atau { error } kalau tidak.
const resolveUnitType = (category, unitType) => {
  const cat = normalizeCategory(category);
  const unit = normalizeUnitType(unitType);

  if (!isValidCategory(cat)) {
    return {
      error: `product harus salah satu dari: ${CATEGORY_NAMES.join(", ")}`,
    };
  }

  const allowed = CATEGORIES[cat];

  // Kategori tanpa pembagian unit: unit_type wajib kosong
  if (allowed.length === 0) {
    return unit === ""
      ? { unitType: null }
      : { error: `kategori ${cat} tidak memakai unit_type` };
  }

  if (!allowed.includes(unit)) {
    return {
      error: `unit_type untuk kategori ${cat} harus salah satu dari: ${allowed.join(", ")}`,
    };
  }

  return { unitType: unit };
};

// Ambil nilai string yang aman (null/undefined -> ""), sudah di-trim.
// Dipakai supaya kolom yang jadi kunci pencarian (model, order_number) selalu
// tersimpan dalam bentuk yang sama dengan yang dipakai saat query.
const trimmed = (value) => String(value ?? "").trim();

module.exports = {
  CATEGORIES,
  CATEGORY_NAMES,
  normalizeCategory,
  isValidCategory,
  unitTypesFor,
  normalizeUnitType,
  resolveUnitType,
  trimmed,
};
