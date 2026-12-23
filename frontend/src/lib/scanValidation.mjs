import { scanSample, templateColumns } from './scanTemplate.mjs';

const SCAN_LABELS = { sn: 'SN', sn_motor: 'Motor', pcb_idu: 'PCB IDU', pcb_odu: 'PCB ODU', pcb_wm: 'PCB WM', frame_pcb: 'Frame PCB', sn_carton: 'SN Karton', sn_accessories: 'SN Aksesoris' };

export function collectScanErrors(data, registration, bomlist = []) {
  const errors = new Map();
  const active = templateColumns(registration);
  if (!active.length) return ['Isi minimal satu contoh barcode di registrasi sebelum scan'];

  for (const key of active) {
    const sample = scanSample(registration[key]);
    const value = String(data[key] ?? '').trim();
    const expected = registration.is_rework ? sample.toUpperCase() : sample;
    const scanned = registration.is_rework ? value.toUpperCase() : value;
    const label = key === 'sn_accessories' ? 'SN aksesoris' : key;
    if (!scanned || scanned === '-') {
      errors.set(key, `${label} wajib diisi sesuai registrasi`);
      continue;
    }
    if (key === 'sn' && /[%$#@!%*^]/.test(scanned)) {
      errors.set(key, 'SN mengandung karakter tidak valid');
      continue;
    }
    if (scanned.length !== expected.length) {
      errors.set(key, `Panjang ${label} harus ${expected.length} karakter`);
      continue;
    }
    const matches = expected.split('').filter((char, index) => char === scanned[index]).length;
    const accuracy = matches / expected.length * 100;
    if (accuracy <= 5) {
      errors.set(key, `${SCAN_LABELS[key]} salah`);
    }
  }

  if (active.includes('sn') && active.includes('sn_carton') && data.sn && data.sn_carton && data.sn !== data.sn_carton) {
    if (!errors.has('sn_carton')) errors.set('sn_carton', 'SN CARTON tidak sama dengan SN UNIT');
  }
  for (const item of bomlist) {
    for (const key of active) {
      const expected = item[key];
      if (!errors.has(key) && expected !== '' && expected != null && data[key] && !data[key].includes(expected)) {
        errors.set(key, `tidak sesuai bomlist ${key} : ${expected}`);
      }
    }
  }
  return [...errors.values()];
}
