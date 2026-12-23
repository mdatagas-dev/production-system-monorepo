const SCAN_FIELDS = [
  "sn",
  "sn_motor",
  "pcb_idu",
  "pcb_odu",
  "pcb_wm",
  "frame_pcb",
  "sn_carton",
  "sn_accessories",
];

const MIN_ACCURATION_PERCENT = 5;
const SCAN_LABELS = { sn: 'SN', sn_motor: 'Motor', pcb_idu: 'PCB IDU', pcb_odu: 'PCB ODU', pcb_wm: 'PCB WM', frame_pcb: 'Frame PCB', sn_carton: 'SN Karton', sn_accessories: 'SN Aksesoris' };

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  throw error;
};

function scanTemplate(registration, key) {
  const sample = registration[key]?.trim();
  return sample === "-" ? "" : sample;
}

function validateScan(searchField, valueRegist) {
  const active = SCAN_FIELDS.filter((key) => scanTemplate(valueRegist, key));
  if (!active.length) badRequest("Isi minimal satu contoh barcode di registrasi sebelum scan");
  const errors = [];
  for (const key of active) {
    const value = searchField[key];
    const label = key === "sn_accessories" ? "SN aksesoris" : key;
    if (!value || value === "-") {
      errors.push(`${label} wajib diisi sesuai registrasi`);
      continue;
    }
    if (key === "sn" && /[%$#@!%*^]/.test(value)) {
      errors.push("SN mengandung karakter tidak valid");
      continue;
    }
    const sample = scanTemplate(valueRegist, key);
    const regist = valueRegist.is_rework ? sample.toUpperCase() : sample;
    if (value.length !== regist.length) {
      errors.push(`Panjang ${label} harus ${regist.length} karakter`);
      continue;
    }
    let matches = 0;
    for (let i = 0; i < regist.length; i++) {
      if (regist[i] === value[i]) matches++;
    }
    const accuration = (matches / regist.length) * 100;
    if (accuration <= MIN_ACCURATION_PERCENT) {
      errors.push(
        `${SCAN_LABELS[key]} salah`,
      );
    }
  }
  if (errors.length) badRequest(errors.join("\n"));
}

module.exports = { SCAN_FIELDS, scanTemplate, validateScan };
