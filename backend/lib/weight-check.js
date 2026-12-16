const { userRole } = require("./user-role");
const reject = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

function modelWeightSettings(body, saved = {}) {
  const flag =
    body.use_scale === undefined ? (saved.use_scale ?? false) : body.use_scale;
  if (![true, false, "true", "false"].includes(flag))
    reject("use_scale harus boolean");
  const use_scale = flag === true || flag === "true";
  const parse = (key) => {
    const value = body[key] === undefined ? saved[key] : body[key];
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "string" && value.trim() === "")
      reject(`${key} harus angka`);
    if (
      !["number", "string"].includes(typeof value) &&
      typeof value.toNumber !== "function"
    )
      reject(`${key} harus angka`);
    const number = Number(value);
    if (
      !Number.isFinite(number) ||
      number < 0 ||
      number > 15 ||
      Math.abs(number * 10000 - Math.round(number * 10000)) > 1e-7
    )
      reject(`${key} harus 0–15 kg, maksimal 4 desimal`);
    return number;
  };
  const weight_min_kg = parse("weight_min_kg");
  const weight_max_kg = parse("weight_max_kg");
  if (use_scale && (weight_min_kg === null || weight_max_kg === null))
    reject("Batas berat wajib diisi jika timbangan aktif");
  if (
    weight_min_kg !== null &&
    weight_max_kg !== null &&
    weight_min_kg > weight_max_kg
  )
    reject("Minimum berat melebihi maksimum");
  return { use_scale, weight_min_kg, weight_max_kg };
}

async function getWeightSpec(db, registration) {
  const models = await db.model.findMany({
    where: {
      model: { equals: registration.model.trim(), mode: "insensitive" },
      unit_type: registration.unit_type ?? null,
    },
    take: 2,
  });
  if (!models.length) reject("Model master tidak ditemukan", 409);
  if (models.length > 1)
    reject("Model master ambigu; perbaiki duplikat model/unit type", 409);
  const settings = modelWeightSettings({}, models[0]);
  if (!settings.use_scale) return null;
  return {
    revision: `${models[0].id}:${settings.weight_min_kg}:${settings.weight_max_kg}`,
    min: settings.weight_min_kg,
    max: settings.weight_max_kg,
    unit: "kg",
    freshness_ms: 2000,
  };
}

function evaluateFrame(input, spec) {
  if (
    !input ||
    typeof input.raw !== "string" ||
    input.raw.length > 64 ||
    !Number.isFinite(input.age_ms) ||
    input.age_ms < 0 ||
    input.age_ms >= spec.freshness_ms
  ) {
    reject("Berat tidak tersedia atau kedaluwarsa; timbang ulang");
  }
  // Browser-provided frames are not authenticated hardware evidence.
  const match = /^(?:ST|US),NT,([+-]) (\d{1,2})\.(\d{4})kg$/.exec(input.raw);
  if (!match) reject("Format berat net kg tidak didukung");
  const ticks = Number(match[2]) * 10000 + Number(match[3]);
  if (ticks > 150000 || ticks % 5 !== 0)
    reject("Berat melebihi kapasitas atau resolusi timbangan");
  const value = (ticks / 10000) * (match[1] === "-" ? -1 : 1);
  return {
    value,
    verdict: value > 0 && value >= spec.min && value <= spec.max ? "PASS" : "FAIL",
  };
}

function evaluateWeight(input, spec) {
  const result = evaluateFrame(input, spec);
  if (result.verdict === "FAIL") return result;
  if (!Array.isArray(input.previous) || input.previous.length !== 2)
    reject("Diperlukan 3 sampel berat dalam batas");
  let newer = input;
  for (const frame of [...input.previous].reverse()) {
    if (evaluateFrame(frame, spec).verdict !== "PASS" ||
        frame.age_ms - newer.age_ms < 200 - 1e-6)
      reject("Sampel berat di luar batas atau terlalu berdekatan");
    newer = frame;
  }
  return result;
}

const canWeigh = (user, registration) => {
  if (user?.id !== registration.userid && userRole(user) !== "admin") {
    reject("Registrasi bukan milik operator", 403);
  }
};

module.exports = {
  getWeightSpec,
  modelWeightSettings,
  evaluateWeight,
  canWeigh,
  reject,
};
