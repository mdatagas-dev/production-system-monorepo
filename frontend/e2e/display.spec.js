import { test, expect } from '@playwright/test';

test('public display loads production lines and opens the selected monitor', async ({ page }) => {
  await page.route('**/master/line', route => route.fulfill({ status: 404, json: { error: 'Not Found' } }));
  await page.route(url => ['/line', '/api/line', '/studio/api/line'].includes(url.pathname), route => route.fulfill({ json: { data: [
    { id: 'line-123', line: 'LINE IDU ASSY INPUT', display: true },
    { line: 'LINE HIDDEN', display: false },
  ] } }));
  await page.route('**/rdps/dashboard?*', route => route.fulfill({ json: { data: [], subline: [] } }));
  await page.goto('/display');
  const line = page.getByRole('link').filter({ hasText: 'LINE IDU ASSY INPUT' });
  await expect(line).toBeVisible();
  await expect(page.getByText('Not Found', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('link').filter({ hasText: 'LINE HIDDEN' })).toHaveCount(0);
  await line.click();
  await expect(page).toHaveURL(/\/display\/line-123$/);
  await expect(page.getByRole('link', { name: /LINE: LINE IDU ASSY INPUT/ })).toBeVisible();
});


test('legacy display redirects publicly and preserves the selected line', async ({ request }) => {
 const response = await request.get('/studio/display?line=LINE%20IDU%20DEMO', { maxRedirects: 0 });
 expect(response.status()).toBe(307);
 const target = new URL(response.headers().location, response.url());
 expect(target.pathname).toBe('/display');
 expect(target.searchParams.get('line')).toBe('LINE IDU DEMO');
});

test('unknown display ID reports an error without opening another monitor', async ({ page }) => {
  await page.route(url => ['/line', '/api/line', '/studio/api/line'].includes(url.pathname), route => route.fulfill({ json: { data: [] } }));
  await page.goto('/display/unknown');
  await expect(page.getByText('Line tidak ditemukan atau tidak ditampilkan', { exact: true })).toBeVisible();
});

test('legacy detail path redirects to the public detail path', async ({ request }) => {
  const response = await request.get('/studio/display/line-123', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers().location, response.url()).pathname).toBe('/display/line-123');
});
