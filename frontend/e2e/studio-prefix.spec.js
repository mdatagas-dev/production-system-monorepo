import { test, expect } from '@playwright/test';

test('Studio prefix applies to navigation, assets and login redirects', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ fullname: 'Admin', roleuser: 'admin' })));
  await page.route('**/pin', route => route.fulfill({ json: { data: [] } }));
  await page.goto('/studio/system/changelogs');
  const navigation = page.getByRole('navigation');
  await expect(navigation.getByRole('link').first()).toBeVisible();
  const links = await navigation.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) expect(link).toMatch(/^\/studio\//);
  const scripts = await page.locator('script[src]').evaluateAll(scripts => scripts.map(script => script.getAttribute('src')));
  expect(scripts.some(src => src.startsWith('/studio/_next/'))).toBe(true);
  await navigation.locator('a[href="/studio/system/pins/create"]').click();
  await expect(page).toHaveURL(/\/studio\/system\/pins\/create$/);
});

test('Studio entry redirects to dashboard and old prefix is not served', async ({ request }) => {
  const rootResponse = await request.get('/', { maxRedirects: 0 });
  expect([307, 308]).toContain(rootResponse.status());
  expect(rootResponse.headers().location).toBe('/studio/dashboard');

  const response = await request.get('/studio', { maxRedirects: 0 });
  expect([307, 308]).toContain(response.status());
  expect(response.headers().location).toBe('/studio/dashboard');
  const old = await request.get('/scan-ac/changelog');
  expect(old.status()).toBe(404);
});
