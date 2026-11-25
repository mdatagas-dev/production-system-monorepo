import { test, expect } from '@playwright/test';
import XLSX from 'sheetjs-style';
for (const lang of ['id', 'en']) {
 test(`downloads an empty BOM-specific scan template (${lang})`, async ({ page }) => {
  await page.addInitScript(lang => { localStorage.setItem('lang', lang); localStorage.setItem('user', JSON.stringify({ roleuser: 'admin' })); }, lang);
  await page.route('**/rdps/scan', route => route.fulfill({ json: {
   validation: { id: 'template-reg', model: 'AC/01', unit_type: 'IDU', order_number: 'ORDER-1', subline: 'LINE IDU', sn: 'SN0001', pcb_idu: 'PCB0001', sn_carton: 'CT0001' },
   total: 0, last: null, weight_spec: null,
   bomlist: [{ sn: 'SN0001', pcb_idu: 'PCB0001', pcb_odu: 'NOT-ACTIVE', model: 'AC/01' }],
  } }));
  let writes = 0;
  await page.route('**/rdps/post', route => { writes++; return route.fulfill({ json: {} }); });
  await page.goto('/studio/manage/scannings/scan/template-reg');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: lang === 'id' ? 'Template Excel' : 'Excel Template', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^template-scan_ORDER-1_AC_01_LINE IDU_template-reg.xlsx$/);
  const book = XLSX.readFile(await download.path(), { cellNF: true });
  expect(book.SheetNames).toEqual(['Data Scan', lang === 'id' ? 'Panduan' : 'Instructions']);
  const sheet = book.Sheets['Data Scan'];
  expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })[0]).toEqual(['sn', 'pcb_idu', 'sn_carton']);
  expect(XLSX.utils.sheet_to_json(sheet)).toEqual([]);
  expect(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[1]], { header: 1 }).flat()).toContain('template-reg');
  for (const cell of Object.values(sheet)) expect(cell?.c).toBeUndefined();
  expect(writes).toBe(0);
 });
}
