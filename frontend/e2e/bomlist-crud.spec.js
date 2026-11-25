import { test, expect } from "@playwright/test";

test.describe("BOM List Management CRUD Flow", () => {
  const mockModels = {
    data: [{ id: "model-1", model: "TAC-09CSD", unit_type: "IDU" }],
  };

  const mockBomList = {
    total: 1,
    totalPages: 1,
    data: [
      {
        id: "bom-1",
        timestamps: "2026-11-12T08:00:00.000Z",
        model: "TAC-09CSD",
        order_number: "ODF-2002",
        po_number: "PO-1001",
        sn: "SN001",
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

    await page.route("**/api/model?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockModels),
      });
    });

    await page.route("**/api/bomlist?*", async (route) => {
      const url = route.request().url();
      if (url.includes("keyword=bom-1")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: mockBomList.data }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(mockBomList),
        });
      }
    });
  });

  test("reads BOM list in data table", async ({ page }) => {
    await page.goto("/studio/master/bomlists");

    await expect(page.locator("h1")).toHaveText("Bomlist");
    await expect(page.locator("table").getByText("TAC-09CSD")).toBeVisible();
    await expect(page.getByText("PO-1001")).toBeVisible();
  });

  test("creates a new BOM list record", async ({ page }) => {
    await page.route("**/api/bomlist/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "BOM created" }),
      });
    });

    await page.goto("/studio/master/bomlists");
    await page.getByRole("link", { name: "Create" }).click();

    await expect(page).toHaveURL(/\/master\/bomlists\/create/);
    await expect(page.locator("h1")).toHaveText("Tambah Bomlist");

    await page.getByRole("combobox", { name: "Model" }).click();
    await page.getByRole("option", { name: "TAC-09CSD IDU" }).click();
    await page.fill('input[name="po_number"]', "PO-9999");
    await page.fill('input[name="order_number"]', "ODF-8888");

    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page).toHaveURL(/\/bomlists\?alert=/);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data Berhasil di tambahkan");
  });

  test("edits an existing BOM list record", async ({ page }) => {
    await page.route("**/api/bomlist/edit/bom-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "BOM updated" }),
      });
    });

    await page.goto("/studio/master/bomlists/edit/bom-1");

    await expect(page.locator("h1")).toHaveText("Edit Bomlist");
    await expect(page.locator('input[name="po_number"]')).toHaveValue("PO-1001");
    await expect(page.getByRole("combobox", { name: "Model" })).toHaveText(
      "TAC-09CSD IDU",
    );

    await page.fill('input[name="po_number"]', "PO-1001-REV");
    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page).toHaveURL(/\/bomlists\?alert=/);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data berhasil di update");
  });

  test("views BOM detail as read-only", async ({ page }) => {
    await page.goto("/studio/master/bomlists/bom-1");

    await expect(page.locator("h1")).toHaveText("Detail Bomlist");
    await expect(page.getByText("PO-1001")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Hapus|Delete/i }),
    ).toHaveCount(0);
  });

  test("deletes a BOM list record from the table with PIN authorization", async ({ page }) => {
    let deleted = false;
    await page.route("**/api/bomlist?*", route => route.fulfill({ json: deleted
      ? { data: [], total: 0, totalPages: 0 } : mockBomList }));
    await page.route("**/api/pin/compare", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "PIN valid" }),
      });
    });

    await page.route("**/api/bomlist/delete/bom-1", async (route) => {
      deleted = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "BOM deleted" }),
      });
    });

    await page.goto("/studio/master/bomlists");

    const row = page.locator("tr", { hasText: "PO-1001" });
    await row.getByRole("button", { name: /Hapus|Delete/i }).click();

    // Confirm dialog appears
    const confirmModal = page.locator("#my_modal_5");
    await expect(confirmModal).toBeVisible();
    await confirmModal.getByRole("button", { name: /Hapus|Delete/i }).click();

    // PIN modal opens
    const pinInput = page.locator('dialog input[name="pin"]');
    await expect(pinInput).toBeVisible();
    await pinInput.fill("12345");
    await page.getByRole("button", { name: /Submit/i }).click();

    await expect(page).toHaveURL(/\/master\/bomlists$/);
    await expect(row).toHaveCount(0);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("data berhasil di hapus");
  });

  test("moves to the previous page after deleting its last row and keeps filters", async ({ page }) => {
    let deleted = false;
    await page.route("**/api/bomlist?*", route => route.fulfill({ json: {
      data: deleted ? [{ ...mockBomList.data[0], id: "bom-2", po_number: "PO-2002" }] : mockBomList.data,
      total: deleted ? 10 : 11, totalPages: deleted ? 1 : 2,
    } }));
    await page.route("**/api/pin/compare", route => route.fulfill({ json: { message: "PIN valid" } }));
    await page.route("**/api/bomlist/delete/bom-1", route => {
      deleted = true;
      return route.fulfill({ json: { message: "BOM deleted" } });
    });
    await page.goto("/studio/master/bomlists?keyword=TAC&page=2&limit=10");
    await page.locator("tr", { hasText: "PO-1001" }).getByRole("button", { name: "Hapus" }).click();
    await page.locator("#my_modal_5").getByRole("button", { name: "Hapus" }).click();
    await page.locator('dialog input[name="pin"]').fill("12345");
    await page.getByRole("button", { name: /Submit/i }).click();
    await expect(page).toHaveURL(/keyword=TAC&page=1&limit=10/);
    await expect(page.getByText("PO-1001")).toHaveCount(0);
    await expect(page.getByText("PO-2002")).toBeVisible();
  });

  test("keeps the row when the delete API rejects the request", async ({ page }) => {
    await page.route("**/api/pin/compare", route => route.fulfill({ json: { message: "PIN valid" } }));
    await page.route("**/api/bomlist/delete/bom-1", route => route.fulfill({ status: 500, json: { error: "Gagal menghapus BOM" } }));
    await page.goto("/studio/master/bomlists");
    await page.locator("tr", { hasText: "PO-1001" }).getByRole("button", { name: "Hapus" }).click();
    await page.locator("#my_modal_5").getByRole("button", { name: "Hapus" }).click();
    await page.locator('dialog input[name="pin"]').fill("12345");
    await page.getByRole("button", { name: /Submit/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Gagal menghapus BOM" })).toBeVisible();
    await expect(page.getByText("PO-1001")).toBeVisible();
  });

  test("shows an error toast and does not delete when the PIN is wrong or expired", async ({ page }) => {
    await page.route("**/api/pin/compare", async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "Pin tidak sesuai" }),
      });
    });

    let deleteCalled = false;
    await page.route("**/api/bomlist/delete/bom-1", async (route) => {
      deleteCalled = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "BOM deleted" }),
      });
    });

    await page.goto("/studio/master/bomlists");

    const row = page.locator("tr", { hasText: "PO-1001" });
    await row.getByRole("button", { name: /Hapus|Delete/i }).click();

    const confirmModal = page.locator("#my_modal_5");
    await expect(confirmModal).toBeVisible();
    await confirmModal.getByRole("button", { name: /Hapus|Delete/i }).click();

    // Submit without a PIN (also covers an expired PIN: backend rejects both the same way)
    const pinInput = page.locator('dialog input[name="pin"]');
    await expect(pinInput).toBeVisible();
    await page.getByRole("button", { name: /Submit/i }).click();

    const errorToast = page.locator('[role="alert"][title="Error"]');
    await expect(errorToast).toBeVisible();
    await expect(errorToast).toContainText("Pin tidak sesuai");

    // Stays on the list, row is not removed, delete endpoint never called
    await expect(page).toHaveURL(/\/master\/bomlists/);
    await expect(page.getByText("PO-1001")).toBeVisible();
    expect(deleteCalled).toBe(false);
  });
});

test.describe("Bomlist PCB field visibility by model unit type", () => {
  const mockModels = {
    data: [
      { id: "m1", model: "AN05CDG", unit_type: "IDU", product: "AC" },
      { id: "m2", model: "AN05CDG", unit_type: "ODU", product: "AC" },
      { id: "m3", model: "WM-10", unit_type: null, product: "WASHING MACHINE" },
    ],
  };

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "superuser", depart: "IT", roleuser: "superuser" })
      );
    });
    await page.route("**/api/model?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockModels),
      });
    });
  });

  test("toggles PCB IDU/ODU fields based on the model+unit-type option chosen", async ({ page }) => {
    await page.goto("/studio/master/bomlists/create");

    const modelSelect = page.getByRole("combobox", { name: "Model" });
    await modelSelect.click();
    await page.getByRole("option", { name: "AN05CDG IDU" }).click();
    await expect(page.locator('input[name="pcb_idu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_odu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_wm"]')).toHaveCount(0);

    await modelSelect.click();
    await page.getByRole("option", { name: "AN05CDG ODU" }).click();
    await expect(page.locator('input[name="pcb_idu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_odu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_wm"]')).toHaveCount(0);
  });

  test("hides PCB IDU and PCB ODU for a washing machine model (no unit type)", async ({ page }) => {
    await page.goto("/studio/master/bomlists/create");

    await page.getByRole("combobox", { name: "Model" }).click();
    await page.getByRole("option", { name: "WM-10" }).click();

    await expect(page.locator('input[name="pcb_idu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_odu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_wm"]')).toBeVisible();
  });

  test("filters the Model options by typing, matching both the model name and the unit type badge", async ({ page }) => {
    await page.goto("/studio/master/bomlists/create");

    const modelSelect = page.getByRole("combobox", { name: "Model" });
    await modelSelect.click();
    await expect(page.getByRole("option", { name: "AN05CDG IDU" })).toBeVisible();
    await expect(page.getByRole("option", { name: "AN05CDG ODU" })).toBeVisible();
    await expect(page.getByRole("option", { name: "WM-10" })).toBeVisible();

    // Filtering by unit type (not just the model name) still matches.
    await modelSelect.fill("ODU");
    await expect(page.getByRole("option", { name: "AN05CDG ODU" })).toBeVisible();
    await expect(page.getByRole("option", { name: "AN05CDG IDU" })).toHaveCount(0);
    await expect(page.getByRole("option", { name: "WM-10" })).toHaveCount(0);

    await page.getByRole("option", { name: "AN05CDG ODU" }).click();
    await expect(page.locator('input[name="pcb_odu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_idu"]')).toHaveCount(0);
  });
});
