import { test } from 'node:test';
import assert from 'node:assert/strict';
import XLSX from 'sheetjs-style';
import JSZip from 'sheetjs-style/jszip.js';
import { templateColumns, createScanTemplate, readScanTemplate } from '../src/lib/scanTemplate.mjs';
import { serializeScanTemplate } from '../src/lib/serializeScanTemplate.mjs';

const registration = { id: 'reg-1', plan: 200, model: 'AC/01', order_number: 'ORDER-01', subline: 'LINE IDU', sn: '000123', pcb_idu: '000456', sn_carton: '000789' };
test('download selects B1 and limits navigation and editing to barcode inputs', () => {
 const { workbook } = createScanTemplate(XLSX, { ...registration, plan: 3 });
 const bytes = serializeScanTemplate(XLSX, workbook);
 const zip = new JSZip(bytes);
 const xml = zip.file('xl/worksheets/sheet1.xml').asText();
 const styles = zip.file('xl/styles.xml').asText().match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)[1].match(/<xf\b[^>]*?\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g);
 assert.match(xml, /<sheetProtection sheet="1" selectLockedCells="1"\/>/);
 assert.match(xml, /<selection activeCell="B1" sqref="B1"\/>/);
 const unlocked = [];
 for (const cell of xml.matchAll(/<c\b[^>]*\br="([AB]\d+)"[^>]*\bs="(\d+)"[^>]*>/g)) {
   const editable = styles[Number(cell[2])].includes('<protection locked="0"/>');
   if (editable) unlocked.push(cell[1]);
   assert.equal(editable, cell[1].startsWith('B'));
 }
 assert.deepEqual(unlocked, ['B1', 'B2', 'B3', 'B5', 'B6', 'B7', 'B9', 'B10', 'B11']);
 assert.doesNotMatch(zip.file('xl/worksheets/sheet2.xml').asText(), /sheetProtection/);
 assert.deepEqual(readScanTemplate(XLSX, XLSX.read(bytes, { type: 'array' }).Sheets['Data Scan']), []);
});
test('template follows populated BOM fields, ignores metadata and preserves barcode text formatting', () => {
 const bom = [{ sn: '000123', pcb_idu: '000456', model: 'AC/01', pcb_odu: 'UNUSED' }];
 assert.deepEqual(templateColumns(registration, bom), ['sn', 'pcb_idu', 'sn_carton']);
 const { workbook, fileName } = createScanTemplate(XLSX, registration, bom);
 assert.deepEqual(workbook.SheetNames, ['Data Scan', 'Panduan']);
 const sheet = workbook.Sheets['Data Scan'];
 assert.deepEqual(['A1', 'A2', 'A3'].map(cell => sheet[cell].v), ['sn', 'pcb_idu', 'sn_carton']);
 assert.equal(sheet.B1.z, '@');
 assert.equal(sheet.B1.v, '');
 assert.equal(sheet.B799.z, '@');
 assert.equal(sheet['!ref'], 'A1:B799');
 assert.equal(sheet.A4, undefined);
 assert.equal(sheet.A5.v, 'sn');

 assert.ok(!fileName.includes('/'));
 const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
 const read = XLSX.read(bytes, { type: 'buffer', cellNF: true, sheetStubs: true });
 assert.equal(read.Sheets['Data Scan'].B1.z, '@');
 assert.equal(read.Sheets['Data Scan'].B799.z, '@');
 for (const cell of Object.values(read.Sheets['Data Scan'])) assert.equal(cell?.c, undefined);
 assert.deepEqual(read.SheetNames, ['Data Scan', 'Panduan']);
 assert.deepEqual(readScanTemplate(XLSX, read.Sheets['Data Scan']), []);
});

test('repeated blocks import as separate scans with leading zeros and missing fields intact', () => {
 const { workbook } = createScanTemplate(XLSX, registration);
 const sheet = workbook.Sheets['Data Scan'];
 sheet.B1 = { t: 's', v: '000001' };
 sheet.B2 = { t: 's', v: '000002' };
 sheet.B3 = { t: 's', v: '000003' };
 sheet.B5 = { t: 's', v: '000004' };
 sheet.B7 = { t: 's', v: '000006' };
 sheet.B797 = { t: 's', v: '000200' };
 const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
 const saved = XLSX.read(bytes, { type: 'buffer' });
 assert.deepEqual(readScanTemplate(XLSX, saved.Sheets['Data Scan']), [
   { sn: '000001', pcb_idu: '000002', sn_carton: '000003' },
   { sn: '000004', pcb_idu: null, sn_carton: '000006' },
   { sn: '000200', pcb_idu: null, sn_carton: null },
 ]);
});

test('template prepares exactly the remaining plan, including string counts and a final single scan', () => {
 for (const lang of ['id', 'en']) {
   for (const [plan, total, remaining] of [[100, 86, 14], ['100', '86', 14], [100, 99, 1], [100, 0, 100]]) {
     const { workbook } = createScanTemplate(XLSX, { ...registration, plan }, [], lang, total);
     const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
     const saved = XLSX.read(bytes, { type: 'buffer', cellNF: true, sheetStubs: true });
     const sheet = saved.Sheets['Data Scan'];
     const last = `B${remaining * 4 - 1}`;
     const beyond = `A${remaining * 4 + 1}`;
     assert.equal(sheet['!ref'], `A1:${last}`);
     assert.equal(sheet[last].z, '@');
     assert.equal(sheet[beyond], undefined);
     assert.equal(sheet.C1, undefined);
     for (let scan = 0; scan < remaining; scan++) {
       const first = scan * 4 + 1;
       assert.deepEqual([0, 1, 2].map(offset => sheet[`A${first + offset}`].v), ['sn', 'pcb_idu', 'sn_carton']);
       assert.equal(sheet[`A${first + 3}`], undefined);
     }
     assert.deepEqual(readScanTemplate(XLSX, sheet), []);
     const notes = XLSX.utils.sheet_to_json(saved.Sheets[lang === 'en' ? 'Instructions' : 'Panduan'], { header: 1 });
     assert.deepEqual(notes.find(row => row[0] === (lang === 'en' ? 'Remaining' : 'Sisa')), [lang === 'en' ? 'Remaining' : 'Sisa', remaining]);
     assert.ok(notes[1][1].includes(`${remaining}`));
   }
 }
});

test('completed plans and invalid quantities do not produce misleading templates', () => {
 for (const total of [100, 101]) {
   assert.throws(() => createScanTemplate(XLSX, { ...registration, plan: 100 }, [], 'id', total), { code: 'PLAN_COMPLETE', message: /Plan sudah terpenuhi/ });
   assert.throws(() => createScanTemplate(XLSX, { ...registration, plan: 100 }, [], 'en', total), { code: 'PLAN_COMPLETE', message: /Plan is complete/ });
 }
 for (const [plan, total] of [[undefined, 0], [null, 0], ['', 0], [-1, 0], ['abc', 0], [100.5, 0], [100, null], [100, -1], [100, 'abc'], [100, 0.5]]) {
   assert.throws(() => createScanTemplate(XLSX, { ...registration, plan }, [], 'id', total), /tidak valid/);
 }
 assert.throws(() => createScanTemplate(XLSX, { ...registration, plan: 262145 }), /batas baris Excel/);
});

test('each active field layout repeats in separate blocks, including single-field registrations', () => {
 for (const fields of [['sn'], ['sn', 'sn_carton', 'sn_accessories'], ['sn', 'pcb_idu', 'sn_motor', 'pcb_odu', 'pcb_wm', 'frame_pcb', 'sn_carton', 'sn_accessories']]) {
   const config = { id: 'blocks', plan: 100, ...Object.fromEntries(fields.map(key => [key, '000001'])) };
   const { workbook } = createScanTemplate(XLSX, config, [], 'id', 86);
   const sheet = workbook.Sheets['Data Scan'];
   const stride = fields.length + 1;
   assert.equal(sheet['!ref'], `A1:B${14 * stride - 1}`);
   const expected = [];
   for (const scan of [0, 1, 13]) {
     const record = {};
     fields.forEach((key, offset) => {
       const value = String(scan * 10 + offset).padStart(6, '0');
       sheet[`B${scan * stride + offset + 1}`] = { t: 's', v: value };
       record[key] = value;
     });
     expected.push(record);
   }
   const saved = XLSX.read(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
   assert.deepEqual(readScanTemplate(XLSX, saved.Sheets['Data Scan']), expected);
 }
});

test('imports existing top-header templates and single-field templates in either orientation', () => {
 for (const matrix of [
   [['sn', 'pcb_idu'], ['000001', '000002']],
   [['sn', '000001'], ['pcb_idu', '000002']],
 ]) {
   assert.deepEqual(readScanTemplate(XLSX, XLSX.utils.aoa_to_sheet(matrix)), [{ sn: '000001', pcb_idu: '000002' }]);
 }
 assert.deepEqual(readScanTemplate(XLSX, XLSX.utils.aoa_to_sheet([['sn', '000001', '000003'], ['pcb_idu', '000002', '000004']])) , [{ sn: '000001', pcb_idu: '000002' }, { sn: '000003', pcb_idu: '000004' }]);
 for (const matrix of [[['sn'], ['000001']], [['sn', '000001']]]) {
   assert.deepEqual(readScanTemplate(XLSX, XLSX.utils.aoa_to_sheet(matrix)), [{ sn: '000001' }]);
 }
 assert.deepEqual(readScanTemplate(XLSX, XLSX.utils.aoa_to_sheet([['sn', 'sn_box', 'extra'], ['000001', '000002', 'note']])) , [{ sn: '000001', sn_box: '000002', extra: 'note' }]);
 assert.deepEqual(readScanTemplate(XLSX, XLSX.utils.aoa_to_sheet([])), []);
});
test('fallback uses registration and includes configured SN without unrelated columns', () => {
 assert.deepEqual(templateColumns(registration, []), ['sn', 'pcb_idu', 'sn_carton']);
 assert.deepEqual(templateColumns({ sn: 'SN', sn_accessories: 'ACC01' }), ['sn', 'sn_accessories']);
 for (const sn_accessories of [null, undefined, '', '  ', ' - ']) {
   assert.deepEqual(templateColumns({ subline: 'LINE IDU ASSY INPUT', sn: 'SN', sn_accessories }), ['sn']);
 }
 assert.throws(() => createScanTemplate(XLSX, {}), /Registrasi/);
});

test('all eight scan columns follow trimmed registration samples', () => {
 const keys = ['sn', 'pcb_idu', 'sn_motor', 'pcb_odu', 'pcb_wm', 'frame_pcb', 'sn_carton', 'sn_accessories'];
 for (const key of keys) {
   for (const blank of [' - ', null, '', '   ', undefined]) {
     const row = Object.fromEntries(keys.map(name => [name, name === key ? ' ABC ' : blank]));
     assert.deepEqual(templateColumns(row), [key]);
   }
 }
});
