import { test, expect } from '@playwright/test';

test('PIN input accepts only digits and limits typing to five characters', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ roleuser: 'admin' })));
  await page.route('**/pin', route => route.fulfill({ json: { data: [] } }));
  await page.goto('/studio/system/pins/create');
  await page.getByRole('button', { name: /Tambah|Create/ }).click();
  const pin = page.getByRole('textbox', { name: 'Pin', exact: true });
  await pin.pressSequentially('123456789');
  await expect(pin).toHaveValue('12345');
  await pin.fill('');
  await pin.pressSequentially('a-1.2e3');
  await expect(pin).toHaveValue('123');
  await pin.fill('01234');
  await expect(pin).toHaveValue('01234');
});
