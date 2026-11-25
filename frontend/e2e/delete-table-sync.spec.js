import { test, expect } from "@playwright/test";

const fixtures = [
  { name: "Model", path: "/master/models", api: "/model", deleteApi: "/model/delete/row-1", row: { model: "DELETE-TARGET", unit_type: "IDU", product: "AC" }, marker: "DELETE-TARGET", paginated: true },
  { name: "User", path: "/master/users", api: "/users", deleteApi: "/users/delete/row-1", row: { username: "delete-target", fullname: "DELETE-TARGET", roleuser: "production" }, marker: "DELETE-TARGET", paginated: true },
  { name: "UPH", path: "/master/uph", api: "/uph", deleteApi: "/uph/delete/row-1", row: { model: { name: "DELETE-TARGET", unitType: "IDU" }, line: { name: "LINE 1" }, uph: 100 }, marker: "DELETE-TARGET", paginated: true },
  { name: "Line", path: "/master/lines", api: "/line", deleteApi: "/line/row-1", row: { line: "DELETE-TARGET", display: false }, marker: "DELETE-TARGET" },
  { name: "PIN", path: "/system/pins/create", api: "/pin", deleteApi: "/pin/delete/row-1", row: { pin: "54321", date: "2026-11-25T08:00:00Z" }, marker: "54321" },
  { name: "History", path: "/manage/scannings/history/reg-1", api: "/rdps/history", deleteApi: "/rdps/delete/row-1", row: { sn: "DELETE-TARGET", pcb_idu: "PCB001", timestamps: "2026-11-25T08:00:00Z" }, marker: "DELETE-TARGET", pin: true, paginated: true },
];

async function setup(page, fixture, { fail = false, lastPage = false } = {}) {
  let deleted = false;
  const reads = [];
  await page.addInitScript(() => localStorage.setItem("user", JSON.stringify({ username: "admin", roleuser: "admin" })));
  await page.route("**/api/**", route => {
    const url = new URL(route.request().url());
    const api = url.pathname.replace(/^\/studio\/api/, "");
    if (api === fixture.deleteApi && route.request().method() === "DELETE") {
      if (fail) return route.fulfill({ status: 400, json: { error: "Delete rejected" } });
      deleted = true;
      return route.fulfill({ json: { message: "Deleted" } });
    }
    if (api === "/pin/compare") return route.fulfill({ json: { message: "Valid PIN" } });
    if (api === fixture.api) {
      reads.push({ page: url.searchParams.get("page"), regist: route.request().headers().idregist });
      const outOfRange = deleted && lastPage && Number(url.searchParams.get("page")) > 1;
      const data = deleted
        ? lastPage && !outOfRange ? [{ ...fixture.row, id: "row-2", model: fixture.name === "UPH" ? { name: "REMAINING" } : "REMAINING", fullname: "REMAINING", username: "remaining-user", sn: "REMAINING" }] : []
        : [{ ...fixture.row, id: "row-1", index: 1 }];
      return route.fulfill({ json: { data, total: lastPage ? deleted ? 10 : 11 : deleted ? 0 : 1, totalPages: lastPage && !deleted ? 2 : 1, validation: { is_rework: false } } });
    }
    return route.fulfill({ json: { data: [] } });
  });
  return reads;
}

async function confirmDelete(page, fixture) {
  const row = page.locator("tbody tr").filter({ hasText: fixture.marker });
  await row.getByRole("button", { name: "Hapus", exact: true }).click();
  await page.locator("dialog:visible").getByRole("button", { name: "Hapus", exact: true }).click();
  if (fixture.pin) {
    await page.locator('#my_modal_6 input[name="pin"]').fill("12345");
    await page.locator("#my_modal_6").getByRole("button", { name: "Submit", exact: true }).click();
  }
  return row;
}

for (const fixture of fixtures) {
  test(`${fixture.name}: successful delete updates the table without reloading`, async ({ page }) => {
    const reads = await setup(page, fixture);
    await page.goto(`/studio${fixture.path}`);
    const row = await confirmDelete(page, fixture);
    await expect(row).toHaveCount(0);
    await expect.poll(() => reads.length).toBeGreaterThan(1);
    await expect(page.getByRole("alert").filter({ hasText: /berhasil|successfully/ })).toBeVisible();
  });

  test(`${fixture.name}: rejected delete keeps the table row`, async ({ page }) => {
    await setup(page, fixture, { fail: true });
    await page.goto(`/studio${fixture.path}`);
    await confirmDelete(page, fixture);
    await expect(page.locator("tbody tr").filter({ hasText: fixture.marker })).toBeVisible();
  });

  if (fixture.paginated) test(`${fixture.name}: deleting the final row returns to a valid page with filters`, async ({ page }) => {
    const reads = await setup(page, fixture, { lastPage: true });
    await page.goto(`/studio${fixture.path}?keyword=TARGET&page=2&limit=10`);
    await confirmDelete(page, fixture);
    await expect(page).toHaveURL(/keyword=TARGET&page=1&limit=10/);
    await expect(page.locator("tbody tr").filter({ hasText: fixture.marker })).toHaveCount(0);
    await expect.poll(() => reads.at(-1)?.page).toBe("1");
    if (fixture.pin) expect(reads.every(read => read.regist === "reg-1")).toBe(true);
  });
}

test("History: changing registration never shows the previous registration's cached scans", async ({ page }) => {
  const fixture = fixtures.find(item => item.name === "History");
  await setup(page, fixture);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route("**/api/registscan?*", route => route.fulfill({ json: {
    total: 1, totalPages: 1, data: [{ id: "reg-2", model: "MODEL 2", order_number: "BATCH 2", subline: "LINE 2", plan: 10, total: 1 }],
  } }));
  await page.route("**/api/rdps/history?*", async route => {
    const registration = route.request().headers().idregist;
    if (registration === "reg-2") await pending;
    return route.fulfill({ json: {
      total: 1, totalPages: 1, validation: { is_rework: false },
      data: [{ id: registration, sn: registration === "reg-1" ? "OLD-REG-SCAN" : "NEW-REG-SCAN" }],
    } });
  });
  await page.goto(`/studio${fixture.path}`);
  await expect(page.getByText("OLD-REG-SCAN")).toBeVisible();
  await page.getByRole("link", { name: "Pemindaian", exact: true }).click();
  await page.getByRole("button", { name: "Riwayat", exact: true }).click();
  try {
    await expect(page).toHaveURL(/history\/reg-2/);
    await expect(page.getByText("OLD-REG-SCAN")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByText("NEW-REG-SCAN")).toBeVisible();
});
