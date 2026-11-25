import { test, expect } from "@playwright/test";

test.describe("Model Management CRUD Flow", () => {
  const mockCategories = {
    data: {
      "Air Conditioner": ["IDU", "ODU"],
    },
  };

  const mockModelList = {
    totalPages: 1,
    data: [
      {
        id: "model-1",
        brand: "TCL",
        model: "TAC-09CSD",
        unit_type: "IDU",
        product: "Air Conditioner",
        pk: 1,
      },
    ],
  };

  const mockSingleModel = {
    data: [
      {
        id: "model-1",
        brand: "TCL",
        model: "TAC-09CSD",
        unit_type: "IDU",
        product: "Air Conditioner",
        pk: 1,
        linkimage: "",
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

    await page.route("**/api/meta/categories", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockCategories),
      });
    });

    await page.route("**/api/model?*", async (route) => {
      const url = route.request().url();
      if (url.includes("keyword=model-1")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(mockSingleModel),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(mockModelList),
        });
      }
    });
  });

  test("reads model list in data table", async ({ page }) => {
    await page.goto("/studio/master/models");

    await expect(page.locator("h1")).toHaveText("Model");
    await expect(page.locator("table").getByText("TAC-09CSD")).toBeVisible();
    await expect(page.locator("table").getByText("IDU")).toBeVisible();
  });

  test("navigates to create page and submits new model", async ({ page }) => {
    await page.route("**/api/model/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Model created" }),
      });
    });

    await page.goto("/studio/master/models");
    await page.getByRole("link", { name: "Create" }).click();

    await expect(page).toHaveURL(/\/master\/models\/create/);
    await expect(page.locator("h1")).toHaveText("Tambah Model");

    await page.selectOption('select[name="product"]', "Air Conditioner");
    await page.selectOption('select[name="unit_type"]', "IDU");
    await page.fill('input[name="brand"]', "TCL");
    await page.fill('input[name="model"]', "TAC-12CSD");
    await page.fill('input[name="pk"]', "1.5");

    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page).toHaveURL(/\/model\?alert=/);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data berhasil di tambahkan");
  });

  test("edits an existing model", async ({ page }) => {
    await page.route("**/api/model/edit/model-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Model updated" }),
      });
    });

    await page.goto("/studio/master/models/edit/model-1");

    await expect(page.locator("h1")).toHaveText("Edit Model");
    await expect(page.locator('input[name="model"]')).toHaveValue("TAC-09CSD");

    await page.fill('input[name="pk"]', "2");
    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page).toHaveURL(/\/model\?alert=/);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data berhasil di update");
  });

  test("views model detail and deletes it", async ({ page }) => {
    await page.route("**/api/model/delete/model-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Model deleted" }),
      });
    });

    await page.goto("/studio/master/models");

    // Detail opens as a modal now (no detail page anymore)
    const row = page.locator("tr", { hasText: "TAC-09CSD" });
    await row.getByRole("button", { name: "Detail" }).click();

    const detailModal = page.locator("dialog[open]");
    await expect(detailModal).toBeVisible();
    await expect(detailModal).toContainText("TAC-09CSD");
    await detailModal.getByRole("button", { name: /Close|Tutup/i }).click();
    await expect(detailModal).toBeHidden();

    // Delete from the table row
    const deleteBtn = row.getByRole("button", { name: /Delete|Hapus/i });
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();

    const confirmModal = page.locator("dialog[open]");
    await expect(confirmModal).toBeVisible();
    await confirmModal.locator('button:has-text("Delete")').click();

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Model berhasil di hapus");
  });
});
