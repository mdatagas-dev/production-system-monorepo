import { test, expect } from '@playwright/test';

test('header refreshes the signed-in full name from the saved profile', async ({ page }) => {
  const id = '11111111-1111-4111-8111-111111111111';
  await page.addInitScript((id) => localStorage.setItem('user', JSON.stringify({ id, username: 'admin', roleuser: 'admin', depart: 'IT' })), id);
  await page.route(/\/users\?/, route => route.fulfill({ json: { data: [{ id, fullname: 'Barbara Ballard', username: 'admin', roleuser: 'admin', depart: 'IT' }], total: 1, totalPages: 1 } }));
  await page.goto('/studio/master/users');
  await expect(page.locator('header')).toContainText('Barbara Ballard');
  await expect(page.locator('header')).not.toContainText('Pengguna');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('user')).fullname)).toBe('Barbara Ballard');
});
