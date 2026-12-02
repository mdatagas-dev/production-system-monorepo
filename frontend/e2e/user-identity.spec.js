import { test, expect } from '@playwright/test';

test('user table displays full name and login username in separate columns', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lang', 'id');
    localStorage.setItem('user', JSON.stringify({ id: 'admin-1', fullname: 'Admin Produksi', username: 'admin', roleuser: 'admin', depart: 'IT' }));
  });
  await page.route(/\/users\?/, route => route.fulfill({
    json: {
      data: [{ id: 'account-1', fullname: 'Operator Produksi', username: 'operator01', roleuser: 'user', departement: 'IT' }],
      total: 1, currentPages: 1, totalPages: 1,
    },
  }));
  await page.goto('/studio/master/users');
  await expect(page.getByRole('columnheader', { name: 'Nama lengkap', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Username', exact: true })).toBeVisible();
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'operator01', exact: true }) });
  await expect(row.getByRole('cell', { name: 'Operator Produksi', exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: 'operator01', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Email', exact: true })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Departemen', exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: 'User', exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: 'IT', exact: true })).toBeVisible();
});
