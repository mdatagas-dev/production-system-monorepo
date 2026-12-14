import { test, expect } from "@playwright/test";
import XLSX from "sheetjs-style";
const registration = {
  id: "reg-export", index: 1, timestamps: "2026-11-24T01:00:00Z",
  model: "TAC-09CSD", unit_type: "IDU", order_number: "ORDER/888",
  po_number: "PO&777", subline: "LINE 1", plan: 100, total: 42, is_rework: false,
};
const exportData = [{ model: "TAC-09CSD", order_number: "ORDER/888", sn: "SN001" }];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lang", "id");
    localStorage.setItem("user", JSON.stringify({ fullname: "Admin", roleuser: "admin", depart: "IT" }));
  });
  await page.route("**/model?*", route => route.fulfill({ json: { data: [] } }));
  await page.route("**/line", route => route.fulfill({ json: { data: [] } }));
  await page.route("**/rdps/total-po-scan?*", route => route.fulfill({ json: { data: [{ ...registration, countsubline: 42 }], total: 1, totalPages: 1 } }));
  await page.route("**/registscan?*", route => route.fulfill({ json: { data: [registration], total: 1, totalPages: 1 } }));
});

test("Scanning keeps management actions and Data Scan keeps production exports", async ({ page }) => {
  await page.goto("/studio/manage/scannings");
  await expect(page.locator("h1")).toHaveText("Pemindaian");
  await expect(page.getByRole("navigation").getByRole("link", { name: /Data Scan|Data Pindai/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ekspor", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Tambah", exact: true })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "ORDER/888" });
  await expect(row.getByRole("link", { name: "Detail", exact: true })).toBeVisible();
  await expect(row.getByRole("link", { name: "Ubah", exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Scan", exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Riwayat", exact: true })).toBeVisible();
});

test("exports a real workbook with the selected row's complete grouping filters", async ({ page }) => {
  await page.route("**/rdps/export-scan-history?*", route => route.fulfill({ json: { data: exportData } }));
  await page.goto("/studio/manage/datascans");
  const requestPromise = page.waitForRequest("**/rdps/export-scan-history?*");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor", exact: true }).click();
  const request = await requestPromise;
  const params = new URL(request.url()).searchParams;
  for (const key of ["model", "unit_type", "order_number", "po_number", "subline"]) {
    expect(params.get(key)).toBe(registration[key]);
  }
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("ORDER_888_TAC-09CSD_LINE 1.xlsx");
  const workbook = XLSX.readFile(await download.path());
  expect(XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]])).toEqual(exportData);
});

for (const [name, body, status, message] of [
  ["server failure", { error: "Data export tidak ditemukan" }, 500, "Data export tidak ditemukan"],
  ["empty history", { data: [] }, 200, "Tidak ada data scan untuk diekspor"],
]) {
  test(`shows feedback for ${name} and allows retry`, async ({ page }) => {
    let downloads = 0;
    page.on("download", () => downloads++);
    await page.route("**/rdps/export-scan-history?*", route => route.fulfill({ status, json: body }));
    await page.goto("/studio/manage/datascans");
    const button = page.getByRole("button", { name: "Ekspor", exact: true });
    await button.click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(button).toBeEnabled();
    expect(downloads).toBe(0);
  });
}

test("Data Scan is directly accessible for IT", async ({ page }) => {
  await page.goto("/studio/manage/datascans");
  await expect(page.locator("h1")).toHaveText("Data Pindai");
  await expect(page.getByRole("button", { name: "Ekspor", exact: true })).toBeVisible();
});

for (const user of [{ roleuser: "QC" }, { roleuser: "user", depart: "QC" }, { roleuser: "superuser", depart: "QC" }]) {
  test(`QC only sees rework and export actions (${user.roleuser})`, async ({ page }) => {
    await page.addInitScript(user => localStorage.setItem("user", JSON.stringify(user)), user);
    await page.route("**/registscan?*", route => {
      expect(new URL(route.request().url()).searchParams.get("is_rework")).toBe("true");
      return route.fulfill({ json: { data: [{ ...registration, is_rework: true }, { ...registration, id: "production", order_number: "PRODUCTION-ONLY" }], total: 1, totalPages: 1 } });
    });
    await page.route("**/rdps/history", route => route.fulfill({ json: { data: exportData } }));
    await page.goto("/studio/manage/scannings?is_rework=false");
    await expect(page.locator("h1")).toHaveText("Rework");
    await expect(page.getByRole("navigation").getByRole("link")).toHaveText(["Rework"]);
    await expect(page.getByText("PRODUCTION-ONLY", { exact: true })).toHaveCount(0);
    const row = page.getByRole("row").filter({ hasText: "ORDER/888" });
    await expect(row.getByRole("button")).toHaveCount(1);
    await expect(row.getByRole("button", { name: "Ekspor", exact: true })).toBeVisible();
    await expect(row.getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Tambah", exact: true })).toHaveCount(0);
    const download = page.waitForEvent("download");
    await row.getByRole("button", { name: "Ekspor", exact: true }).click();
    expect((await download).suggestedFilename()).toContain("rework.xlsx");
  });
}

test("QC cannot open other modules or Scanning management pages by URL", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("user", JSON.stringify({ roleuser: "QC" })));
  await page.route("**/registscan?*", route => route.fulfill({ json: { data: [{ ...registration, is_rework: true }], total: 1, totalPages: 1 } }));
  for (const path of ["dashboard", "master/users", "master/models", "manage/repairs", "system/changelogs", "display", ...["create", "edit/reg-export", "reg-export", "scan/reg-export", "history/reg-export"].map(path => `manage/scannings/${path}`)]) {
    await page.goto(`/studio/${path}`);
    await expect(page).toHaveURL(/\/studio\/manage\/scannings\?is_rework=true$/);
    await expect(page.getByRole("button", { name: "Ekspor", exact: true })).toBeVisible();
  }
});

test("rework export uses only the selected registration's history", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("user", JSON.stringify({ roleuser: "user", depart: "QC" })));
  await page.route("**/registscan?*", route => route.fulfill({ json: { data: [{ ...registration, is_rework: true }], total: 1, totalPages: 1 } }));
  await page.route("**/rdps/history", route => route.fulfill({ json: { data: [{ sn: "REWORK001" }] } }));
  await page.goto("/studio/manage/scannings");
  const requestPromise = page.waitForRequest("**/rdps/history");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor", exact: true }).click();
  const request = await requestPromise;
  expect(request.headers().idregist).toBe(registration.id);
  expect(new URL(request.url()).search).toBe("");
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain("rework.xlsx");
  const workbook = XLSX.readFile(await download.path());
  expect(XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]])).toEqual([{ sn: "REWORK001" }]);
});

test("export remains usable on mobile with keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("user", JSON.stringify({ roleuser: "QC" })));
  await page.route("**/registscan?*", route => route.fulfill({ json: { data: [{ ...registration, is_rework: true }], total: 1, totalPages: 1 } }));
  await page.route("**/rdps/history", route => route.fulfill({ json: { data: exportData } }));
  await page.goto("/studio/manage/scannings");
  await page.getByRole("button", { name: "Tutup sidebar", exact: true }).click();
  const button = page.getByRole("button", { name: "Ekspor", exact: true });
  await button.focus();
  await expect(button).toBeFocused();
  const downloadPromise = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  await downloadPromise;
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const roleuser of ['user', 'superuser']) {
  test(`PPC has no Data Scan or export capability (${roleuser})`, async ({ page }) => {
    await page.addInitScript(roleuser => localStorage.setItem('user', JSON.stringify({ roleuser, depart: 'ppc' })), roleuser);
    await page.goto('/studio/manage/scannings');
    await expect(page.getByRole('row').filter({ hasText: 'ORDER/888' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ekspor', exact: true })).toHaveCount(0);
    await expect(page.getByRole('navigation').getByRole('link', { name: /Data Scan|Data Pindai/ })).toHaveCount(0);
  });
}
