import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
  test(`release logs show the new release and preserve history (${lang})`, async ({ page }) => {
    await page.addInitScript(lang => {
      localStorage.setItem('lang', lang);
      localStorage.setItem('user', JSON.stringify({ roleuser: 'admin', fullname: 'Admin' }));
    }, lang);
    await page.goto('/studio/system/changelogs');
    await expect(page.locator('main')).toContainText('v2.2.0');
    await expect(page.locator('main')).toContainText(lang === 'id' ? 'Koneksi ulang otomatis timbangan' : 'Automatic scale reconnection');
    await expect(page.locator('main')).toContainText(lang === 'id' ? 'pilih port timbangan sekali' : 'select the scale port once');
    await expect(page.locator('main')).toContainText('Zen/Firefox');
    await expect(page.locator('main')).toContainText('HTTPS');
    for (const version of ['v2.1.0', 'v2.0.1', 'v2.0.0', 'v1.3.0', 'v1.2.0']) await expect(page.locator('main')).toContainText(version);
    await expect(page.locator('main')).toContainText(lang === 'id' ? 'Modul Repair' : 'Repair module');
    await expect(page.locator('main')).toContainText(lang === 'id' ? 'Kedaluwarsa' : 'Expired');
  });
}
