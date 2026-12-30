import { test, expect } from '@playwright/test';

test('night monitor keeps pre-midnight output and displays current hourly achievement', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-30T01:35:00+07:00') });
  await page.route('**/line', route => route.fulfill({ json: { data: [
    { id: 'wm-night', line: 'LINE WM ASSY INPUT', display: true },
  ] } }));
  await page.route('**/rdps/dashboard?*', route => route.fulfill({ json: { data: [{
    model: 'WF105N1', suph: 40, total: 220,
    uph: [{ time: 23, record: '180' }, { time: 24, record: '25' }, { time: 1, record: '15' }],
  }], subline: [] } }));
  await page.goto('/display/wm-night');
  const row = hour => page.getByRole('row').filter({ hasText: hour });
  await expect(row('23:00 – 00:00')).toContainText('180');
  await expect(row('00:00 – 01:00')).toContainText('25');
  await expect(row('01:00 – 02:00')).toContainText('LIVE');
  await expect(row('01:00 – 02:00')).toContainText('37.5%');
  await expect(page.getByText('Output Jam Ini', { exact: true }).locator('..')).toContainText('15');
  await expect(page.getByText('Total Shift 2', { exact: true }).locator('..')).toContainText('220');
  await expect(page.locator('tbody tr').first()).toContainText('07:00 – 08:00');
  await expect(row('02:00 – 03:00')).toContainText('—');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(row('01:00 – 02:00')).toContainText('37.5%');
});

test('display cards use the available width for each line group', async ({ page }) => {
  await page.route(url => ['/line', '/api/line', '/studio/api/line'].includes(url.pathname), route => route.fulfill({ json: { data: [
    { id: 'idu-1', line: 'LINE IDU 1', display: true },
    { id: 'idu-2', line: 'LINE IDU 2', display: true },
    { id: 'odu-1', line: 'LINE ODU 1', display: true },
    ...[1, 2, 3].map(id => ({ id: `wm-${id}`, line: `LINE WM ${id}`, display: true })),
  ] } }));
  await page.route('**/rdps/dashboard?*', route => route.fulfill({ json: { data: [], subline: [] } }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/display');
  for (const [group, count] of [['IDU', 2], ['ODU', 1], ['WM', 3]]) {
    const section = page.locator('section').filter({ has: page.getByRole('heading', { name: group, exact: true }) });
    await expect(section.getByRole('link')).toHaveCount(count);
    const grid = section.locator('.grid');
    await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(count);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const grid of await page.locator('section .grid').all()) {
    await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
  }
});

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

test('display retries and isolates failed lines while retaining previous totals', async ({ page }) => {
  const lines = [1, 2, 3, 4].map(id => ({ id, line: 'LINE IDU ' + id }));
  let phase = 0;
  let retries = 0;
  await page.clock.install();
  await page.route('**/line', route => route.fulfill({ json: { data: lines } }));
  await page.route('**/rdps/dashboard?*', route => {
    const name = new URL(route.request().url()).searchParams.get('keyword');
    if (name === lines[0].line && phase === 0) {
      retries++;
      return route.fulfill({ status: 503, json: {} });
    }
    if (name === lines[1].line && phase === 1) return route.abort();
    return route.fulfill({ json: { data: [{ total: 42 + phase }] } });
  });
  await page.goto('/display');
  const card = index => page.getByRole('link').filter({ hasText: lines[index].line });
  await expect(card(0)).toContainText('Belum tersedia');
  expect(retries).toBe(2);
  await expect(card(3)).toContainText('42');
  phase = 1;
  await page.clock.fastForward(15000);
  await expect(card(0)).toContainText('43');
  await expect(card(1)).toContainText('Data terakhir');
  await expect(card(1)).toContainText('42');
  phase = 2;
  await page.clock.fastForward(15000);
  await expect(card(1)).toContainText('44');
  await expect(card(1)).toContainText('Aktif');
});


test('large monitor shows exactly three hourly rows with scroll access to the rest', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-30T01:35:00+07:00') });
  await page.route('**/line', route => route.fulfill({ json: { data: [
    { id: 'wm-readable', line: 'LINE WM ASSY INPUT', display: true },
  ] } }));
  await page.route('**/rdps/dashboard?*', route => route.fulfill({ json: { data: [{
    model: 'PREVIOUS', suph: 400, total: 100, uph: [{ time: 22, record: '100' }],
  }, {
    model: 'WF105N1', suph: 400, total: 12120,
    uph: [{ time: 23, record: '11705' }, { time: 24, record: '400' }, { time: 1, record: '15' }],
  }], subline: [] } }));
  await page.goto('/display/wm-readable');
  const currentRow = page.getByRole('row').filter({ hasText: '01:00 – 02:00' });
  const output = page.getByText('Output Jam Ini', { exact: true }).locator('..').locator('div').last();
  const shiftTotal = page.getByText('Total Shift 2', { exact: true }).locator('..').locator('div').last();
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 1280, height: 720 },
    { width: 1024, height: 576 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(output).toContainText('15');
    await expect(shiftTotal).toContainText('12220');
    const summaryFont = await output.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(summaryFont).toBeGreaterThanOrEqual(44);
    expect(summaryFont).toBeLessThanOrEqual(80);
    expect(await currentRow.getByRole('cell').nth(2).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(viewport.width >= 1024 ? 55 : 42);
    expect(await currentRow.getByRole('cell').first().locator('span').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(viewport.width >= 1024 ? 38 : 29);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const table = page.getByRole('table');
    await expect(table).toBeVisible();
    expect(await table.locator('..').evaluate(el => el.clientHeight)).toBeGreaterThan(120);
    await expect(table.locator('tbody tr')).toHaveCount(24);
    const geometry = await table.evaluate(el => ({
      viewport: el.parentElement.clientHeight,
      header: el.tHead.getBoundingClientRect().height,
      row: el.tBodies[0].rows[0].getBoundingClientRect().height,
      scrollable: el.parentElement.scrollHeight > el.parentElement.clientHeight,
    }));
    expect((geometry.viewport - geometry.header) / geometry.row).toBeGreaterThan(2.97);
    expect((geometry.viewport - geometry.header) / geometry.row).toBeLessThan(3.03);
    expect(geometry.scrollable).toBe(true);
    if (viewport.width >= 1024) {
      if (viewport.height >= 720) {
        await expect(page.getByRole('button', { name: 'Ekspor CSV' })).toBeInViewport();
      }
      await currentRow.scrollIntoViewIfNeeded();
      await page.clock.runFor(1000);
      const visible = await currentRow.evaluate(el => {
        const row = el.getBoundingClientRect();
        const table = el.closest('table');
        const container = table.parentElement.getBoundingClientRect();
        return row.top >= table.tHead.getBoundingClientRect().bottom - 1 && row.bottom <= container.bottom + 1;
      });
      expect(visible).toBe(true);
    } else {
      expect(await table.locator('..').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    }
  }
  const scrollRegion = page.getByRole('region', { name: 'Data produksi per jam, gulir untuk melihat jam lainnya' });
  await scrollRegion.focus();
  await scrollRegion.press('Home');
  await page.clock.runFor(1000);
  await expect(page.getByRole('row').filter({ hasText: '07:00 – 08:00' })).toBeInViewport();
  await scrollRegion.press('End');
  await page.clock.runFor(1000);
  await expect(page.getByRole('row').filter({ hasText: '06:00 – 07:00' })).toBeInViewport();
  await expect(page.getByRole('row').filter({ hasText: '07:00 – 08:00' })).not.toBeInViewport();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('tbody tr')).toHaveCount(24);
  await page.getByRole('button', { name: 'Ekspor CSV' }).focus();
  await expect(page.getByRole('button', { name: 'Ekspor CSV' })).toBeFocused();
});
