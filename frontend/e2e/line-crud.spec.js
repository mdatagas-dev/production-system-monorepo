import { test, expect } from "@playwright/test";

test.describe("Line Management CRUD Flow", () => {
  const mockLineList = {
    data: [
      {
        id: "line-1",
        line: "LINE 1",
        display: true,
      },
    ],
  };

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "superuser", depart: "IT", roleuser: "superuser" })
      );
    });

    await page.route("**/api/line", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockLineList),
      });
    });

    await page.goto("/studio/master/lines");
  });

  test("reads line list in data table", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Line");
    await expect(page.getByText("LINE 1")).toBeVisible();

    const checkbox = page.locator('input[type="checkbox"]');
    await expect(checkbox).toBeChecked();
  });

  test("creates a new line inline", async ({ page }) => {
    await page.route("**/api/line/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Line added" }),
      });
    });

    await page.fill('input[name="line"]', "LINE 2");
    await page.click('button[type="submit"]:has-text("Add")');

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data line berhasil di tambahkan");
  });

  test("updates line display toggle via PATCH", async ({ page }) => {
    await page.route("**/api/line/*/display", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Display updated" }),
      });
    });

    const checkbox = page.locator('input[type="checkbox"]');
    await checkbox.click();

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Display line berhasil di update");
  });

  test("deletes line record", async ({ page }) => {
    await page.route("**/api/line/*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Deleted" }),
      });
    });

    const deleteBtn = page.getByRole("button", { name: /Hapus|Delete/i });
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data line berhasil di hapus");
  });
});
