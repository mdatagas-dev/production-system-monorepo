import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
  for (const roleuser of ['user', 'superuser']) {
    for (const department of ['ENG', 'IT', 'ppc', 'QC']) {
      test(`${roleuser}/${department} menu follows department (${lang})`, async ({ page }) => {
        await page.addInitScript(({ lang, roleuser, department }) => {
          localStorage.setItem('lang', lang);
          localStorage.setItem('user', JSON.stringify({ fullname: 'Operator', roleuser, depart: department }));
        }, { lang, roleuser, department });
        await page.route('**/registscan?*', route => route.fulfill({ json: { data: [], total: 0, totalPages: 1 } }));
        const qcUser = roleuser === 'user' && department === 'QC';
        await page.goto(qcUser ? '/studio/manage/scannings' : '/studio/system/changelogs');
        const labels = [];
        if (!qcUser) labels.push(lang === 'en' ? 'Dashboard' : 'Dasbor');
        if (department === 'IT') labels.push(lang === 'en' ? 'User' : 'Pengguna');
        if (department === 'ENG') labels.push('Model', 'Line', 'Bomlist');
        if (roleuser === 'superuser') labels.push('UPH');
        if (department === 'IT' || department === 'ppc') labels.push(lang === 'en' ? 'Scanning' : 'Pemindaian');
        if (department === 'QC') labels.push('Rework');
        if (department === 'QC' && roleuser === 'superuser') labels.push('Repair');
        if (department === 'IT') labels.push(lang === 'en' ? 'Auth Production' : 'Autentikasi Produksi');
        if (!qcUser) labels.push(lang === 'en' ? 'Release Logs' : 'Log Rilis');
        await expect(page.getByRole('navigation').getByRole('link')).toHaveText(labels);
      });
    }
  }
}

test("superuser IT cannot open other departments management pages directly", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ roleuser: 'superuser', depart: 'IT' })));
  await page.route('**/line', route => route.fulfill({ json: { data: [] } }));
  await page.route('**/rdps/dashboard?*', route => route.fulfill({ json: { data: [] } }));
  for (const path of ['/master/models', '/master/lines', '/master/bomlists', '/manage/repairs']) {
    await page.goto(`/studio${path}`);
    await expect(page).toHaveURL(/\/studio\/dashboard$/);
  }
});

test('ENG can open engineering management pages', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ roleuser: 'user', depart: 'ENG' })));
  await page.route('**/line', route => route.fulfill({ json: { data: [] } }));
  await page.goto('/studio/master/lines');
  await expect(page).toHaveURL(/\/studio\/master\/lines$/);
  await expect(page.getByRole('button', { name: /Tambah|Add/ })).toBeVisible();
});
