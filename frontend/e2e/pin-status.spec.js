import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
  test(`PIN status and midnight rollover (${lang})`, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-11-17T16:59:59Z') });
    await page.addInitScript(lang => {
      localStorage.setItem('lang', lang);
      localStorage.setItem('user', JSON.stringify({ roleuser: 'admin' }));
    }, lang);
    await page.route('**/pin', route => route.fulfill({ json: { data: [
      { id: 'old', pin: '11111', date: '2026-11-16T00:00:00Z' },
      { id: 'today', pin: '22222', date: '2026-11-17T00:00:00Z' },
      { id: 'future', pin: '33333', date: '2026-11-18T00:00:00Z' },
    ] } }));
    await page.goto('/studio/system/pins/create');
    const row = pin => page.getByRole('row').filter({ has: page.getByRole('cell', { name: pin, exact: true }) });
    await expect(row('11111')).toContainText(lang === 'en' ? 'Expired' : 'Kedaluwarsa');
    await expect(row('22222')).toContainText(lang === 'en' ? 'Valid' : 'Berlaku');
    await expect(row('33333')).toContainText(lang === 'en' ? 'Not yet valid' : 'Belum berlaku');
    await page.clock.fastForward(2000);
    await expect(row('22222')).toContainText(lang === 'en' ? 'Expired' : 'Kedaluwarsa');
    await expect(row('33333')).toContainText(lang === 'en' ? 'Valid' : 'Berlaku');
  });
}
