import { test, expect } from '@playwright/test';
import XLSX from 'sheetjs-style';
for (const lang of ['id', 'en']) {
 test(`downloads an empty BOM-specific scan template (${lang})`, async ({ page }) => {
  await page.addInitScript(lang => { localStorage.setItem('lang', lang); localStorage.setItem('user', JSON.stringify({ roleuser: 'user', departement: 'ppc' })); }, lang);
  await page.route('**/rdps/scan', route => route.fulfill({ json: {
   validation: { id: 'template-reg', model: 'AC/01', unit_type: 'IDU', order_number: 'ORDER-1', subline: 'LINE IDU ASSY INPUT', sn: 'SN0001', sn_accessories: 'ACC01', pcb_idu: 'PCB0001', sn_carton: 'CT0001' },
   total: 0, last: null, weight_spec: null,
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
  expect(download.suggestedFilename()).toMatch(/^template-scan_ORDER-1_AC_01_LINE IDU ASSY INPUT_template-reg.xlsx$/);
  const book = XLSX.readFile(await download.path(), { cellNF: true });
  expect(book.SheetNames).toEqual(['Data Scan', lang === 'id' ? 'Panduan' : 'Instructions']);
  const sheet = book.Sheets['Data Scan'];
  expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })[0]).toEqual(['sn', 'pcb_idu', 'sn_carton', 'sn_accessories']);
  expect(XLSX.utils.sheet_to_json(sheet)).toEqual([]);
  expect(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[1]], { header: 1 }).flat()).toContain('template-reg');
  for (const cell of Object.values(sheet)) expect(cell?.c).toBeUndefined();
  expect(writes).toBe(0);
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
