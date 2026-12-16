const FIELDS = ['sn', 'pcb_idu', 'sn_motor', 'pcb_odu', 'pcb_wm', 'frame_pcb', 'sn_carton', 'sn_accessories'];
const LABELS = ['Serial Number', 'PCB IDU', 'SN Motor', 'PCB Outdoor / Portable', 'PCB WM', 'Frame PCB', 'SN Karton / Carton', 'SN Aksesoris'];

export function scanSample(value) {
  const sample = String(value ?? '').trim();
  return sample === '-' ? '' : sample;
}

export function templateColumns(registration) {
  return FIELDS.filter(key => scanSample(registration?.[key]));
}

export function createScanTemplate(XLSX, registration, bomlist = [], lang = 'id') {
  if (!registration?.id) throw new Error(lang === 'en' ? 'Registration is not available' : 'Registrasi belum tersedia');
  const columns = templateColumns(registration);
  if (!columns.length) throw new Error(lang === 'en' ? 'No scan fields are configured' : 'Belum ada field scan yang dikonfigurasi');
  const sheet = XLSX.utils.aoa_to_sheet([columns]);
  sheet['!cols'] = columns.map(() => ({ wch: 28 }));
  for (let col = 0; col < columns.length; col++) {
    const header = sheet[XLSX.utils.encode_cell({ r: 0, c: col })];
    header.s = { font: { name: 'Arial', bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '20277D' } } };
    // Styled blanks preserve text formatting without creating empty import records.
    for (let row = 1; row <= 200; row++) {
      sheet[XLSX.utils.encode_cell({ r: row, c: col })] = { t: 'n', v: '', z: '@', s: { font: { name: 'Arial', color: { rgb: '0000FF' } }, numFmt: '@' } };
    }
  }
  sheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 200, c: columns.length - 1 } });
  const english = lang === 'en';
  const notes = [
    [english ? 'Offline scan template' : 'Template scan sementara'],
    [english ? 'Instructions' : 'Petunjuk', english ? 'Fill Data Scan from row 2. Keep header names unchanged. All barcode cells are text to preserve leading zeros. 200 rows are prepared; add rows as needed.' : 'Isi Data Scan mulai baris 2. Jangan ubah nama kolom. Sel barcode berformat teks agar angka nol di depan tetap tersimpan. Tersedia 200 baris awal; tambah baris bila diperlukan.'],
    ['ID Registrasi / Registration', registration.id], ['Model', registration.model || ''], ['Unit', registration.unit_type || ''], ['Order', registration.order_number || ''], ['PO', registration.po_number || ''], ['Line', registration.subline || ''],
    [english ? 'Column source' : 'Sumber kolom', english ? 'Active scan fields from registration' : 'Field scan aktif pada registrasi'],
    ...columns.map(key => [key, LABELS[FIELDS.indexOf(key)]]),
    [english ? 'Example only; do not copy to Data Scan' : 'Contoh saja; jangan salin ke Data Scan'], columns,
    columns.map(key => `CONTOH-${key.toUpperCase()}-000001`),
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
