import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
const label = lang === 'en' ? 'Reset password' : 'Atur ulang kata sandi';
test(`reset confirmation, errors and retry (${lang})`, async ({ page }) => {
  await page.addInitScript((language) => localStorage.setItem('lang', language), lang);
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin', roleuser: 'admin' })));
  await page.route(/\/users\?/, route => route.fulfill({ json: {
    data: [{ id: '11111111-1111-4111-8111-111111111111', fullname: 'Operator Produksi', username: 'operator01', roleuser: 'IT' }], total: 1, totalPages: 1,
  } }));
  let attempts = 0;
  await page.route('**/users/reset-password/*', route => {
    expect(route.request().method()).toBe('POST');
    attempts++;
    return route.fulfill({ status: attempts === 1 ? 500 : 200, json: attempts === 1 ? { error: 'Gagal mereset password' } : { message: 'Password berhasil direset' } });
  });
  await page.goto('/studio/master/users');
  await page.getByRole('table').getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: label });
  await expect(dialog).toContainText('Operator Produksi');
  await expect(dialog).toContainText('Minimal8@');
  await dialog.getByRole('button', { name: lang === 'en' ? 'Cancel' : 'Batal' }).click();
  expect(attempts).toBe(0);
  await page.getByRole('table').getByRole('button', { name: label, exact: true }).click();
  await dialog.getByRole('button', { name: label, exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Gagal mereset password');
  await dialog.getByRole('button', { name: label, exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(`[role="alert"][title="${lang === 'en' ? 'Success' : 'Sukses'}"]`)).toContainText(lang === 'en' ? 'Password reset to Minimal8@' : 'Kata sandi berhasil diatur ulang ke Minimal8@');
  expect(attempts).toBe(2);
});

}
