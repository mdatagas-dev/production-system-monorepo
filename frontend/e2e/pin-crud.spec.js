import { test, expect } from "@playwright/test";

test.describe("Auth Production (PIN) CRUD Flow", () => {
  const mockPinList = {
    data: [
      {
        id: "pin-1",
        pin: "54321",
        date: "2026-11-12T08:00:00.000Z",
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

    await page.route("**/pin", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockPinList),
      });
    });

    await page.goto("/studio/system/pins/create");
  });

  test("reads PIN list in data table and opens/closes create modal", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Auth Production");
    await expect(page.getByText("54321")).toBeVisible();

    const createBtn = page.getByRole("button", { name: "Create" });
    await expect(createBtn).toBeVisible();
    await createBtn.click();

    const dialog = page.locator("dialog").first();
    await expect(dialog).toBeVisible();

    const cancelBtn = page.getByRole("button", { name: /Batal/i });
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();
    await expect(dialog).not.toBeVisible();
  });

  test("submits create PIN form successfully", async ({ page }) => {
    await page.route("**/pin/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Pin created successfully" }),
      });
    });

    const createBtn = page.getByRole("button", { name: "Create" });
    await createBtn.click();

    await page.fill('input[name="pin"]', "99887");
    await page.fill('input[name="date"]', "2026-11-12");

    await page.click('button[type="submit"]:has-text("Simpan")');

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Pin created successfully");
  });

  test("deletes PIN through confirmation dialog", async ({ page }) => {
    await page.route("**/pin/delete/*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Pin deleted successfully" }),
      });
    });

    const deleteBtn = page.getByRole("button", { name: /Hapus|Delete/i });
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();

    await expect(page.getByText("Apakah kamu yakin akan hapus data ini ?")).toBeVisible();
    const confirmDeleteBtn = page.locator('dialog[open] button:has-text("Delete")');
    await confirmDeleteBtn.click();

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Pin berhasil di hapus");
  });
});
