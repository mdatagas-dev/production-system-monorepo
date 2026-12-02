import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
  test(`password changes use edit without a reset action (${lang})`, async ({ page }) => {
    await page.addInitScript((language) => localStorage.setItem('lang', language), lang);
    await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin', roleuser: 'admin', depart: 'IT' })));
    await page.route(/\/users\?/, route => route.fulfill({ json: {
      data: [{ id: '11111111-1111-4111-8111-111111111111', fullname: 'Operator Produksi', username: 'operator01', roleuser: 'user', departement: 'IT' }], total: 1, totalPages: 1,
    } }));
    await page.route('**/users/password/*', route => route.fulfill({ json: { password: null } }));
    await page.goto('/studio/master/users');
    const table = page.getByRole('table');
    await expect(table.getByRole('row', { name: /operator01/ })).toBeVisible();
    await expect(table.getByRole('button', { name: /Reset password|Atur ulang kata sandi/ })).toHaveCount(0);
    await table.getByRole('button', { name: lang === 'en' ? 'Edit' : 'Ubah', exact: true }).click();
    await expect(page.locator('dialog[open] input[name="password"]')).toBeVisible();
  });
}
