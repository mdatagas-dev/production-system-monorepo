import { test } from 'node:test';
import assert from 'node:assert/strict';
import XLSX from 'sheetjs-style';
import { templateColumns, createScanTemplate } from '../src/lib/scanTemplate.mjs';

const registration = { id: 'reg-1', model: 'AC/01', order_number: 'ORDER-01', subline: 'LINE IDU', sn: '000123', pcb_idu: '000456', sn_carton: '000789' };
test('template follows populated BOM fields, ignores metadata and preserves barcode text formatting', () => {
 const bom = [{ sn: '000123', pcb_idu: '000456', model: 'AC/01', pcb_odu: 'UNUSED' }];
 assert.deepEqual(templateColumns(registration, bom), ['sn', 'pcb_idu', 'sn_carton']);
 const { workbook, fileName } = createScanTemplate(XLSX, registration, bom);
 assert.deepEqual(workbook.SheetNames, ['Data Scan', 'Panduan']);
 const sheet = workbook.Sheets['Data Scan'];
 assert.deepEqual(XLSX.utils.sheet_to_json(sheet, { header: 1 })[0], ['sn', 'pcb_idu', 'sn_carton']);
 assert.equal(sheet.A2.z, '@');
 assert.equal(sheet.A2.v, '');

 assert.ok(!fileName.includes('/'));
 const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
 const read = XLSX.read(bytes, { type: 'buffer', cellNF: true, sheetStubs: true });
 assert.equal(read.Sheets['Data Scan'].A2.z, '@');
 for (const cell of Object.values(read.Sheets['Data Scan'])) assert.equal(cell?.c, undefined);
 assert.deepEqual(read.SheetNames, ['Data Scan', 'Panduan']);
 assert.equal(XLSX.utils.sheet_to_json(read.Sheets['Data Scan']).length, 0);
});
test('fallback uses registration and includes required SN without unrelated columns', () => {
 assert.deepEqual(templateColumns(registration, []), ['sn', 'pcb_idu', 'sn_carton']);
 assert.deepEqual(templateColumns({ sn: 'SN', sn_accessories: 'NOT-VISIBLE' }), ['sn']);
 assert.throws(() => createScanTemplate(XLSX, {}), /Registrasi/);
});
