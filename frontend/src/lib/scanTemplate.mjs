const FIELDS = ['sn', 'pcb_idu', 'sn_motor', 'pcb_odu', 'pcb_wm', 'frame_pcb', 'sn_carton', 'sn_accessories'];
const LABELS = ['Serial Number', 'PCB IDU', 'SN Motor', 'PCB Outdoor / Portable', 'PCB WM', 'Frame PCB', 'SN Karton / Carton', 'SN Aksesoris'];

export function scanSample(value) {
  const sample = String(value ?? '').trim();
  return sample === '-' ? '' : sample;
}

export function templateColumns(registration) {
  return FIELDS.filter(key => scanSample(registration?.[key]));
}

export function readScanTemplate(XLSX, sheet) {
  const options = { raw: false, dateNF: 'yyyy-mm-dd', defval: null };
  const matrix = XLSX.utils.sheet_to_json(sheet, { ...options, header: 1, blankrows: false });
  const knownFields = [...FIELDS, 'sn_box', 'pn_carton'];
  const sideHeaders = matrix.length > 0
    && matrix.every(row => knownFields.includes(row[0]))
    && !matrix[0].slice(1).some(value => knownFields.includes(value));
  if (!sideHeaders) return XLSX.utils.sheet_to_json(sheet, options);

  const records = [];
  const blocks = [];
  let block = [];
  const seen = new Set();
  for (const row of matrix) {
    if (seen.has(row[0])) {
      blocks.push(block);
      block = [];
      seen.clear();
    }
    block.push(row);
    seen.add(row[0]);
  }
  blocks.push(block);
  for (const rows of blocks) {
    const width = Math.max(...rows.map(row => row.length));
    for (let col = 1; col < width; col++) {
      const values = rows.map(row => row[col] ?? null);
      if (values.every(value => value === null || value === '')) continue;
      records.push(Object.fromEntries(rows.map((row, index) => [row[0], values[index]])));
    }
  }
  return records;
}

export function createScanTemplate(XLSX, registration, bomlist = [], lang = 'id', scannedTotal = 0) {
  if (!registration?.id) throw new Error(lang === 'en' ? 'Registration is not available' : 'Registrasi belum tersedia');
  const columns = templateColumns(registration);
  if (!columns.length) throw new Error(lang === 'en' ? 'No scan fields are configured' : 'Belum ada field scan yang dikonfigurasi');
  const plan = Number(registration.plan);
  const scanned = Number(scannedTotal);
  if (registration.plan == null || registration.plan === '' || scannedTotal == null || scannedTotal === ''
    || !Number.isSafeInteger(plan) || plan < 0 || !Number.isSafeInteger(scanned) || scanned < 0) {
    throw new Error(lang === 'en' ? 'Plan or scan total is invalid' : 'Plan atau total scan tidak valid');
  }
  const remaining = Math.max(0, plan - scanned);
  if (!remaining) throw Object.assign(new Error(lang === 'en' ? 'Plan is complete. No scans remain.' : 'Plan sudah terpenuhi. Tidak ada sisa scan.'), { code: 'PLAN_COMPLETE' });
  const blockHeight = columns.length + 1;
  if (remaining > Math.floor(1048577 / blockHeight)) throw new Error(lang === 'en' ? 'Remaining scan blocks exceed the Excel row limit.' : 'Blok sisa scan melebihi batas baris Excel.');
  const sheet = XLSX.utils.aoa_to_sheet([]);
  sheet['!protect'] = { selectLockedCells: true, selectUnlockedCells: false };
  sheet['!cols'] = [{ wch: 28 }, { wch: 28 }];
  for (let scan = 0; scan < remaining; scan++) {
    for (let field = 0; field < columns.length; field++) {
      const row = scan * blockHeight + field;
      sheet[XLSX.utils.encode_cell({ r: row, c: 0 })] = { t: 's', v: columns[field], s: { font: { name: 'Arial', bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '20277D' } } } };
      // Each block is one scan; inputs in column B retain leading zeros.
      sheet[XLSX.utils.encode_cell({ r: row, c: 1 })] = { t: 'n', v: '', z: '@', s: { font: { name: 'Arial', color: { rgb: '0000FF' } }, numFmt: '@' } };
    }
  }
  sheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: remaining * blockHeight - 2, c: 1 } });
  const english = lang === 'en';
  const notes = [
    [english ? 'Offline scan template' : 'Template scan sementara'],
    [english ? 'Instructions' : 'Petunjuk', english ? `Fill one scan per block in column B beside the headers in column A. Blocks repeat downward with one blank row between them. Only input cells can be selected. Use Down, Enter, or Tab to move to the next input; set the scanner suffix to Enter or Tab. Barcode cells are text to preserve leading zeros. ${remaining} scan blocks are prepared for the remaining plan.` : `Isi satu hasil scan per blok di kolom B, di samping header pada kolom A. Blok berulang ke bawah dengan satu baris kosong antarblok. Hanya sel isian yang bisa dipilih. Gunakan panah bawah, Enter, atau Tab ke isian berikutnya; atur akhiran scanner ke Enter atau Tab. Sel barcode berformat teks agar angka nol di depan tetap tersimpan. Tersedia ${remaining} blok scan sesuai sisa plan.`],
    ['ID Registrasi / Registration', registration.id], ['Model', registration.model || ''], ['Unit', registration.unit_type || ''], ['Order', registration.order_number || ''], ['PO', registration.po_number || ''], ['Line', registration.subline || ''],
    ['Plan', plan], [english ? 'Scanned' : 'Sudah scan', scanned], [english ? 'Remaining' : 'Sisa', remaining],
    [english ? 'Column source' : 'Sumber kolom', english ? 'Active scan fields from registration' : 'Field scan aktif pada registrasi'],
    ...columns.map(key => [key, LABELS[FIELDS.indexOf(key)]]),
    [english ? 'Example only; do not copy to Data Scan' : 'Contoh saja; jangan salin ke Data Scan'],
    ...columns.map(key => [key, `CONTOH-${key.toUpperCase()}-000001`]),
    [english ? 'Note' : 'Catatan', english ? 'This file records scans temporarily. Import and system validation are separate steps; downloading does not submit production data.' : 'File ini untuk mencatat scan sementara. Impor dan validasi sistem merupakan langkah terpisah; unduhan tidak menyimpan hasil produksi.'],
  ];
  const guidance = XLSX.utils.aoa_to_sheet(notes);
  guidance['!cols'] = [{ wch: 44 }, { wch: 100 }];
  for (const [key, cell] of Object.entries(guidance)) if (!key.startsWith('!')) cell.s = { font: { name: 'Arial' }, alignment: { wrapText: true, vertical: 'top' } };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Data Scan');
  XLSX.utils.book_append_sheet(workbook, guidance, english ? 'Instructions' : 'Panduan');
  const name = ['template-scan', registration.order_number, registration.model, registration.subline, registration.id].filter(Boolean).join('_').replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');
  return { workbook, fileName: `${name}.xlsx` };
}
