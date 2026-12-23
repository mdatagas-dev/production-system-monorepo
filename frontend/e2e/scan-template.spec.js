import { test, expect } from '@playwright/test';
import XLSX from 'sheetjs-style';
import JSZip from 'sheetjs-style/jszip.js';
import fs from 'node:fs/promises';
for (const lang of ['id', 'en']) {
 test(`downloads an empty BOM-specific scan template (${lang})`, async ({ page }) => {
  await page.addInitScript(lang => { localStorage.setItem('lang', lang); localStorage.setItem('user', JSON.stringify({ roleuser: 'user', departement: 'ppc' })); }, lang);
  let scanLoads = 0;
  await page.route('**/rdps/scan', route => route.fulfill({ json: {
   validation: { id: 'template-reg', plan: 100, model: 'AC/01', unit_type: 'IDU', order_number: 'ORDER-1', subline: 'LINE IDU ASSY INPUT', sn: 'SN0001', sn_accessories: 'ACC01', pcb_idu: 'PCB0001', sn_carton: 'CT0001' },
   total: ++scanLoads === 1 ? 85 : 86, last: null, weight_spec: null,
   bomlist: [{ sn: 'SN0001', pcb_idu: 'PCB0001', pcb_odu: 'NOT-ACTIVE', model: 'AC/01' }],
  } }));
  let writes = 0;
  await page.route('**/rdps/post', route => { writes++; return route.fulfill({ json: {} }); });
  await page.goto('/studio/manage/scannings/scan/template-reg');
  await expect(page.locator('input[name="sn_accessories"]')).toBeVisible();
  await expect(page.locator('input[name="sn_accessories"]')).toHaveAttribute('required', '');
  await expect(page.getByRole('region', { name: /Cek berat|Weight check/ })).toHaveCount(0);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: lang === 'id' ? 'Template Excel' : 'Excel Template', exact: true }).click();
  const download = await downloadPromise;
  const zip = new JSZip(await fs.readFile(await download.path()));
  expect(zip.file('xl/worksheets/sheet1.xml').asText()).toContain('<sheetProtection sheet="1" selectLockedCells="1"/>');
  expect(zip.file('xl/worksheets/sheet1.xml').asText()).toContain('<selection activeCell="B1" sqref="B1"/>');
  expect(zip.file('xl/styles.xml').asText()).toContain('<protection locked="0"/>');
  expect(download.suggestedFilename()).toMatch(/^template-scan_ORDER-1_AC_01_LINE IDU ASSY INPUT_template-reg.xlsx$/);
  const book = XLSX.readFile(await download.path(), { cellNF: true, sheetStubs: true });
  expect(book.SheetNames).toEqual(['Data Scan', lang === 'id' ? 'Panduan' : 'Instructions']);
  const sheet = book.Sheets['Data Scan'];
  expect(['A1', 'A2', 'A3', 'A4'].map(cell => sheet[cell].v)).toEqual(['sn', 'pcb_idu', 'sn_carton', 'sn_accessories']);
  expect(sheet.B1.z).toBe('@');
  expect(sheet.B69.z).toBe('@');
  expect(sheet['!ref']).toBe('A1:B69');
  expect(sheet.A71).toBeUndefined();
  expect(sheet.C1).toBeUndefined();
  for (let scan = 0; scan < 14; scan++) {
   expect([0, 1, 2, 3].map(offset => sheet[`A${scan * 5 + offset + 1}`].v)).toEqual(['sn', 'pcb_idu', 'sn_carton', 'sn_accessories']);
   expect(sheet[`A${scan * 5 + 5}`]).toBeUndefined();
  }
  expect(scanLoads).toBeGreaterThanOrEqual(2);
  expect(sheet.B1.v).toBeUndefined();
  expect(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[1]], { header: 1 }).flat()).toContain('template-reg');
  for (const cell of Object.values(sheet)) expect(cell?.c).toBeUndefined();
  const samples = ['000001', '000002', '000003', '000004'];
  samples.forEach((value, row) => { sheet[`B${row + 1}`] = { t: 's', v: value }; });
  const lastSamples = ['000101', '000102', '000103', '000104'];
  lastSamples.forEach((value, row) => { sheet[`B${row + 66}`] = { t: 's', v: value }; });
  await page.getByRole('button', { name: lang === 'id' ? 'Impor Excel' : 'Import Excel', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({ name: 'filled-template.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) });
  for (const value of [...samples, ...lastSamples]) await expect(dialog.getByText(value, { exact: true })).toBeVisible();
  await expect(dialog.locator('tbody tr')).toHaveCount(2);
  await expect(dialog.getByRole('button', { name: lang === 'id' ? 'Impor Semua' : 'Import All', exact: true })).toBeEnabled();
  expect(writes).toBe(0);
 });

 test(`does not download a template after the plan is completed (${lang})`, async ({ page }) => {
  await page.addInitScript(lang => { localStorage.setItem('lang', lang); localStorage.setItem('user', JSON.stringify({ roleuser: 'ppc' })); }, lang);
  let total = 100;
  await page.route('**/rdps/scan', route => route.fulfill({ json: {
   validation: { id: 'complete', plan: 100, sn: '000001' },
   total, last: null, weight_spec: null, bomlist: [],
  } }));
  let downloads = 0;
  page.on('download', () => { downloads++; });
  await page.goto('/studio/manage/scannings/scan/complete');
  const button = page.getByRole('button', { name: lang === 'id' ? 'Template Excel' : 'Excel Template', exact: true });
  for (total of [100, 100, 101, null]) {
   await button.click();
   const message = total === null
    ? (lang === 'id' ? 'Gagal memuat progres scan terbaru' : 'Failed to load the current scan progress')
    : (lang === 'id' ? 'Plan sudah terpenuhi' : 'Plan is complete');
   const toast = page.getByRole(total === null ? 'alert' : 'status').filter({ hasText: message });
   await expect(toast).toBeVisible();
   await expect(toast).toHaveAttribute('title', total === null ? 'Error' : (lang === 'id' ? 'Informasi' : 'Info'));
   if (total !== null) await expect(page.getByRole('alert').filter({ hasText: message })).toHaveCount(0);
   await expect(toast).toHaveCSS('position', 'fixed');
   await expect(button).toBeEnabled();
   expect(downloads).toBe(0);
   if (total !== null) await toast.getByRole('button', { name: 'Tutup notifikasi' }).click();
   await expect(toast).toHaveCount(0);
  }
 });
}

test('assembly input without an accessory template hides the accessory field', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ roleuser: 'ppc' })));
  await page.route('**/rdps/scan', route => route.fulfill({ json: {
    validation: { id: 'no-accessory', subline: 'LINE IDU ASSY INPUT', sn: 'SN0001', sn_accessories: '' },
    total: 0, last: null, weight_spec: null, bomlist: [],
  } }));
  await page.goto('/studio/manage/scannings/scan/no-accessory');
  await expect(page.locator('input[name="sn"]')).toBeVisible();
  await expect(page.locator('input[name="sn_accessories"]')).toHaveCount(0);
});

test('carton-only registration saves without a unit SN', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ roleuser: 'ppc' })));
  await page.route('**/rdps/scan', route => route.fulfill({ json: {
    validation: { id: 'carton', sn: ' - ', pcb_idu: ' ', sn_carton: ' CT001 ' },
    total: 0, last: null, weight_spec: null, bomlist: [],
  } }));
  const writes = [];
  await page.route('**/rdps/post', route => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { data: { id: 'saved' } } });
  });
  await page.goto('/studio/manage/scannings/scan/carton');
  const carton = page.locator('input[name="sn_carton"]');
  await expect(carton).toBeFocused();
  await expect(carton).toHaveAttribute('maxlength', '5');
  await expect(page.locator('input[name="sn"],input[name="pcb_idu"]')).toHaveCount(0);
  await carton.fill('CT002');
  await carton.press('Enter');
  await expect.poll(() => writes).toEqual([{ id_regist: 'carton', sn_carton: 'CT002' }]);
});
