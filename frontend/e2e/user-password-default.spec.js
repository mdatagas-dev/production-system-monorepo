import { test, expect } from '@playwright/test';

test('new users supply their own required password', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin-1', username: 'admin', roleuser: 'admin', depart: 'IT' })));
  await page.route(/\/users\?/, route => route.fulfill({ json: { data: [] } }));
  await page.goto('/studio/master/users');
  await page.getByRole('button', { name: 'Tambah' }).click();

  const modal = page.locator('dialog[open]');
  await expect(modal.getByRole('heading', { name: 'Tambah User' })).toBeVisible();
  await expect(modal.locator('input[name="email"]')).toHaveCount(0);
  await modal.locator('input[name="fullname"]').fill('Operator Produksi');
  await expect(modal.locator('input[name="fullname"]')).toHaveValue('Operator Produksi');
  await expect(modal).not.toContainText('Minimal8@');
  await expect(modal.locator('input[name="password"]')).toBeVisible();
  await expect(modal.locator('input[name="password"]')).toHaveAttribute('required', '');
  await expect(modal.locator('input[name="password"]')).toHaveValue('');
  await modal.locator('input[name="password"]').fill('CustomPassword42!');

  const password = await modal.locator('form', { has: page.locator('input[name="fullname"]') }).evaluate((form) => new FormData(form).get('password'));
  expect(password).toBe('CustomPassword42!');
});

test('editing a user prefills the stored password and preserves profile fields', async ({ page }) => {
  const id = '11111111-1111-4111-8111-111111111111';
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin-1', roleuser: 'admin', depart: 'IT' })));
  await page.route(/\/users\?/, route => route.fulfill({ json: { data: [{ id, username: 'operator01', fullname: 'Operator Produksi', roleuser: 'user', departement: 'IT' }] } }));
  await page.route('**/users/password/*', route => route.fulfill({ json: { password: 'StoredPassword42!' } }));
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
  await expect(modal.locator('select[name="roleuser"]')).toHaveValue('user');
  await expect(modal.locator('select[name="departement"]')).toHaveValue('IT');
  await expect(modal.locator('input[name="password"]')).toBeVisible();
  await expect(modal.locator('input[name="password"]')).not.toHaveAttribute('required', '');
  await expect(modal.locator('input[name="password"]')).toHaveValue('StoredPassword42!');
  await expect(modal.locator('input[name="password"]')).toHaveAttribute('type', 'password');
  await modal.getByRole('button', { name: 'Tampilkan kata sandi' }).click();
  await expect(modal.locator('input[name="password"]')).toHaveAttribute('type', 'text');
  await modal.locator('input[name="fullname"]').fill('Operator Baru');
  await modal.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.locator('[role="alert"][title="Error"]')).toContainText('Mock save');
  expect(payload.fullname).toBe('Operator Baru');
  expect(payload.username).toBe('operator01');
  expect(payload.roleuser).toBe('user');
  expect(payload.departement).toBe('IT');
  expect(payload.password).toBe('StoredPassword42!');
  await modal.locator('select[name="roleuser"]').selectOption('superuser');
  await modal.locator('select[name="departement"]').selectOption('ENG');
  await modal.locator('input[name="password"]').fill('ChangedPassword42!');
  await modal.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect.poll(() => payload.password).toBe('ChangedPassword42!');
  expect(payload.roleuser).toBe('superuser');
  expect(payload.departement).toBe('ENG');
});

for (const scenario of ['legacy', 'error']) {
  test(`editing handles ${scenario} password values`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ id: 'admin', roleuser: 'admin', depart: 'IT' })));
    await page.route(/\/users\?/, route => route.fulfill({ json: { data: [{ id: 'user-1', username: 'operator01', fullname: 'Operator', roleuser: 'user', departement: 'Warehouse' }] } }));
    await page.route('**/users/password/*', route => route.fulfill({
      status: scenario === 'error' ? 500 : 200,
      json: scenario === 'error' ? { error: 'Gagal memuat password' } : { password: null },
    }));
    await page.goto('/studio/master/users');
    await page.getByRole('row', { name: /operator01/ }).getByRole('button', { name: 'Ubah' }).click();
    if (scenario === 'error') {
      await expect(page.locator('[role="alert"][title="Error"]')).toContainText('Gagal memuat password');
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    } else {
      await expect(page.locator('dialog[open] input[name="password"]')).toHaveValue('');
      await expect(page.locator('dialog[open] select[name="departement"]')).toHaveValue('Warehouse');
    }
  });
}
