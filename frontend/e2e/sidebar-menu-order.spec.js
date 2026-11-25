import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
  test(`Master starts with User, Model, Line, Bomlist and UPH (${lang})`, async ({ page }) => {
    await page.addInitScript(lang => {
      localStorage.setItem('lang', lang);
      localStorage.setItem('user', JSON.stringify({ fullname: 'Admin', roleuser: 'admin' }));
    }, lang);
    await page.goto('/studio/system/changelogs');
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link')).toHaveText([
      lang === 'en' ? 'Dashboard' : 'Dasbor',
      lang === 'en' ? 'User' : 'Pengguna', 'Model', 'Line', 'Bomlist', 'UPH',
      lang === 'en' ? 'Scanning' : 'Pemindaian', 'Repair', lang === 'en' ? 'Auth Production' : 'Autentikasi Produksi',
      lang === 'en' ? 'Release Logs' : 'Log Rilis',
    ]);
  });
}
