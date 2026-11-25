import { test, expect } from '@playwright/test';

test('new users receive the default password', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin-1', username: 'admin', roleuser: 'admin' })));
  await page.route(/\/users\?/, route => route.fulfill({ json: { data: [] } }));
  await page.goto('/studio/master/users');
  await page.getByRole('button', { name: 'Tambah' }).click();

  const modal = page.locator('dialog[open]');
  await expect(modal.getByRole('heading', { name: 'Tambah User' })).toBeVisible();
  await expect(modal.locator('input[name="email"]')).toHaveCount(0);
  await modal.locator('input[name="fullname"]').fill('Operator Produksi');
  await expect(modal.locator('input[name="fullname"]')).toHaveValue('Operator Produksi');
  await expect(modal.getByRole('status')).toContainText('Minimal8@');
  await expect(modal.locator('input[name="password"]')).toBeHidden();
  const password = await modal.locator('form', { has: page.locator('input[name="fullname"]') }).evaluate((form) => new FormData(form).get('password'));
  expect(password).toBe('Minimal8@');
});

test('editing a user omits password and preserves profile fields', async ({ page }) => {
  const id = '11111111-1111-4111-8111-111111111111';
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin-1', roleuser: 'admin' })));
  await page.route(/\/users\?/, route => route.fulfill({ json: { data: [{ id, username: 'operator01', fullname: 'Operator Produksi', roleuser: 'IT' }] } }));
  let payload;
  await page.route('**/users/update/*', route => {
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { error: 'Mock save keeps the form open' }, status: 400 });
  });
  await page.goto('/studio/master/users');
  await page.getByRole('row', { name: /operator01/ }).getByRole('button', { name: 'Ubah' }).click();

  const modal = page.locator('dialog[open]');
  await expect(modal.getByRole('heading', { name: 'Ubah User' })).toBeVisible();
  await expect(modal.locator('input[name="fullname"]')).toHaveValue('Operator Produksi');
  await expect(modal.locator('input[name="password"]')).toHaveCount(0);
  await modal.locator('input[name="fullname"]').fill('Operator Baru');
  await modal.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.locator('[role="alert"][title="Error"]')).toContainText('Mock save');
  expect(payload.fullname).toBe('Operator Baru');
  expect(payload.username).toBe('operator01');
  expect(payload).not.toHaveProperty('password');
});
