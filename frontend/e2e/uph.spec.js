import { test, expect } from "@playwright/test";

test.describe("UPH Management CRUD Flow", () => {
  let mockUphList = {
    total: 1,
    totalPages: 1,
    data: [
      {
        id: "uph-1",
        index: 1,
        model: { name: "TAC-09CSD", unitType: "IDU" },
        line: { name: "LINE 1" },
        uph: 150,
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

    await page.route("**/uph?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockUphList),
      });
    });

    await page.route("**/model*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [{ id: "m1", model: "TAC-09CSD", unit_type: "IDU" }] }),
      });
    });

    await page.route("**/line*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [{ id: "l1", line: "LINE 1" }] }),
      });
    });

    await page.goto("/studio/master/uph");
  });

  test("reads UPH data table and opens/closes create modal", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("UPH");
    await expect(page.locator("table").getByText("TAC-09CSD")).toBeVisible();

    const createBtn = page.getByRole("button", { name: "Create" });
    await expect(createBtn).toBeVisible();
    await createBtn.click();

    const modalTitle = page.getByRole("heading", { name: "Tambah UPH" });
    await expect(modalTitle).toBeVisible();

    const cancelBtn = page.getByRole("button", { name: /Batal/i });
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();
    await expect(modalTitle).not.toBeVisible();
  });

  test("submits create UPH form successfully", async ({ page }) => {
    await page.route("**/uph/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "UPH created successfully" }),
      });
    });

    const createBtn = page.getByRole("button", { name: "Create" });
    await createBtn.click();

    await page.selectOption('select[name="model"]', "m1");
    await page.selectOption('select[name="line"]', "l1");
    await page.fill('input[name="uph"]', "180");

    await page.click('button[type="submit"]:has-text("Simpan")');

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data UPH berhasil di tambahkan");
  });

  test("deletes UPH record through confirmation dialog", async ({ page }) => {
    await page.route("**/uph/delete/*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "UPH deleted successfully" }),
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
    await expect(toast).toContainText("Data UPH berhasil di hapus");
  });
});
