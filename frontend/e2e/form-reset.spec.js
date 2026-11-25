import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lang', 'en');
    localStorage.setItem('user', JSON.stringify({ roleuser: 'admin', fullname: 'Admin' }));
  });
});

for (const close of ['save', 'cancel', 'escape', 'backdrop']) {
  test(`user creation starts empty after ${close}`, async ({ page }) => {
    await page.route('**/users?*', route => route.fulfill({ json: { data: [], total: 0, totalPages: 1 } }));
    await page.route('**/users/regist', route => route.fulfill({ json: { message: 'Saved' } }));
    await page.goto('/studio/master/users');
    await page.getByRole('link', { name: 'Add', exact: true }).count().then(async count => {
      if (count) await page.getByRole('link', { name: 'Add', exact: true }).click();
      else await page.getByRole('button', { name: 'Add', exact: true }).click();
    });
    const dialog = page.locator('dialog[open]');
    await dialog.locator('[name=username]').fill('newuser');
    await dialog.locator('[name=fullname]').fill('New User');
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: 'QC', exact: true }).click();
    if (close === 'save') await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    if (close === 'cancel') await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    if (close === 'escape') await page.keyboard.press('Escape');
    if (close === 'backdrop') await dialog.locator('.modal-backdrop button').click({ position: { x: 5, y: 5 }, force: true });
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog.locator('[name=username]')).toHaveValue('');
    await expect(dialog.locator('[name=fullname]')).toHaveValue('');
    await expect(dialog.getByRole('combobox')).not.toContainText('QC');
  });
}

for (const [path, endpoint, field] of [
  ['master/lines', 'line', 'line'],
  ['master/uph', 'uph', 'uph'],
  ['system/pins/create', 'pin', 'pin'],
]) {
  test(`${field} modal clears canceled input`, async ({ page }) => {
    await page.route(url => [`/${endpoint}`, `/api/${endpoint}`, `/studio/api/${endpoint}`].includes(url.pathname), route => route.fulfill({ json: { data: [], total: 0, totalPages: 1 } }));
    await page.route('**/model?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/line', route => route.fulfill({ json: { data: [] } }));
    await page.goto(`/studio/${path}`);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const dialog = page.locator('dialog[open]');
    await dialog.locator(`input[name=${field}]`).fill(field === 'line' ? 'LINE TEST' : '123');
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog.locator(`input[name=${field}]`)).toHaveValue('');
  });
}
