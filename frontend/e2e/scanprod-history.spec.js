import { test, expect } from "@playwright/test";

test.describe("Scan Production History CRUD Flow", () => {
  const mockHistoryData = {
    total: 1,
    totalPages: 1,
    validation: { is_rework: false },
    data: [
      {
        id: "hist-1",
        timestamps: "2026-11-12T08:00:00.000Z",
        sn: "SN001",
        sn_motor: "MOT01",
        pcb_idu: "IDU01",
        pcb_odu: "ODU01",
        pcb_wm: "-",
        frame_pcb: "-",
        sn_accessories: "-",
        sn_carton: "SN001",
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

    await page.route("**/api/rdps/history?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockHistoryData),
      });
    });
  });

  test("renders history table and triggers excel export", async ({ page }) => {
    let exportRequested = false;
    await page.route("**/api/rdps/history?keyword=", async (route) => {
      exportRequested = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockHistoryData),
      });
    });

    // Id registrasi datang dari URL: /scannings/history/{registId}
    await page.goto("/studio/manage/scannings/history/reg-1");

    await expect(page.locator("h1")).toHaveText("Riwayat Scanning");
    await expect(page.getByText("SN001").first()).toBeVisible();
    await expect(page.getByText("Production", { exact: true })).toBeVisible();

    const exportBtn = page.getByRole("button", { name: "Export" });
    await expect(exportBtn).toBeVisible();
    await exportBtn.click();

    await page.waitForTimeout(500);
    expect(exportRequested).toBe(true);
  });

  test("edits scan history entry with PIN validation in modal dialog", async ({ page }) => {
    await page.route("**/api/pin/compare", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "PIN valid" }),
      });
    });

    await page.route("**/api/rdps/edit/hist-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "data berhasil di ubah" }),
      });
    });

    await page.goto("/studio/manage/scannings/history/reg-1");

    // Open edit dialog modal from table
    const editBtn = page.getByRole("button", { name: /Edit/i }).first();
    await expect(editBtn).toBeVisible();
    await editBtn.click();

    // Verify modal title
    await expect(page.locator("h3:has-text('Edit Riwayat Scanning')")).toBeVisible();

    // Click submit/Save inside modal to trigger PIN modal
    await page.click('#form-scan-edit button[type="submit"]:has-text("Save")');

    // PIN modal
    const pinInput = page.locator('#edit_pin_modal input[name="pin"]');
    await expect(pinInput).toBeVisible();
    await pinInput.fill("12345");
    await page.click('#edit_pin_modal button[type="submit"]:has-text("Submit")');

    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("data berhasil di ubah");
  });

  test("deletes scan history entry with PIN confirmation", async ({ page }) => {
    await page.route("**/api/pin/compare", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "PIN valid" }),
      });
    });

    await page.route("**/api/rdps/delete/hist-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "data berhasil di hapus" }),
      });
    });

    await page.goto("/studio/manage/scannings/history/reg-1");

    const deleteBtn = page.getByRole("button", { name: /Hapus|Delete/i });
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();

    // Confirm modal
    const confirmModal = page.locator("#my_modal_5");
    await expect(confirmModal).toBeVisible();
    await confirmModal.locator('button:has-text("Delete")').click();

    // PIN modal
    const pinInput = page.locator('dialog input[name="pin"]');
    await expect(pinInput).toBeVisible();
    await pinInput.fill("12345");
    await page.click('dialog button[type="submit"]:has-text("Submit")');

    await expect(page).toHaveURL(/\/manage\/scannings\/history\/reg-1\?alert=/);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("data berhasil di hapus");
  });
});
