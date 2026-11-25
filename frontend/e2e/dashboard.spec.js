import { test, expect } from "@playwright/test";

test.describe("Dashboard Production Flow", () => {
  const mockDashboardData = {
    subline: [
      { subline: "LINE 1 ASSY INPUT" },
      { subline: "LINE 2 ASSY INPUT" },
    ],
    data: [
      {
        model: "TAC-09CSD/XS",
        suph: 120,
        total: 450,
        uph: Array.from({ length: 24 }, (_, i) => ({
          record: i >= 7 && i <= 15 ? 50 : 0,
        })),
      },
    ],
  };

  test.beforeEach(async ({ page }) => {
    // Inject logged in user into localStorage before loading page
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "operator", depart: "IT", roleuser: "superuser" })
      );
    });

    await page.route("**/rdps/dashboard*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockDashboardData),
      });
    });

    await page.goto("/studio/dashboard");
  });

  test("renders KPI summary cards and model breakdown", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Dashboard");

    // KPI cards
    await expect(page.getByText("Total Output", { exact: true })).toBeVisible();
    await expect(page.getByText("Target Shift")).toBeVisible();
    await expect(page.getByText("Pencapaian Line")).toBeVisible();
    await expect(page.getByText("Output Jam Ini")).toBeVisible();
    await expect(page.getByText("Model Berjalan")).toBeVisible();

    // Model breakdown card
    await expect(page.getByRole("heading", { name: "TAC-09CSD/XS" })).toBeVisible();
    await expect(page.getByText("450 unit")).toBeVisible();
  });

  test("toggles 24 Jam vs Shift Aktif filter on matrix table", async ({ page }) => {
    const table = page.locator("table");
    await expect(table).toBeVisible();

    const allFilterBtn = page.getByRole("button", { name: "24 Jam" });
    const shiftFilterBtn = page.getByRole("button", { name: /Shift.*Saja/i });

    await expect(allFilterBtn).toBeVisible();
    await expect(shiftFilterBtn).toBeVisible();

    // In 24 Jam mode, table has all 24 time slot rows
    const rowsInitial = await table.locator("tbody tr").count();
    expect(rowsInitial).toBe(24);

    // Switch to shift only
    await shiftFilterBtn.click();
    const rowsFiltered = await table.locator("tbody tr").count();
    expect(rowsFiltered).toBeLessThan(24);

    // Switch back to 24 Jam
    await allFilterBtn.click();
    const rowsRestored = await table.locator("tbody tr").count();
    expect(rowsRestored).toBe(24);
  });
});
