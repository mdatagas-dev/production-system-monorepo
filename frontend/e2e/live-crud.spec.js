import { test, expect } from "@playwright/test";
import * as XLSX from "sheetjs-style";

test.describe.serial("Live Local Backend CRUD Integration", () => {
  const testLineName = `LINE_LIVE_${Date.now()}`;
  const testPinValue = `${Math.floor(10000 + Math.random() * 90000)}`;
  const testModelName = `MODEL_LIVE_${Date.now()}`;

  test("1. logs in through real local authentication endpoint", async ({ page }) => {
    await page.goto("/auth/login");

    await page.fill('input[name="username"]', "mdata");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator("h1")).toHaveText("Dashboard");
  });

  test("2. executes real Line CRUD on local database", async ({ page }) => {
    // Authenticate
    await page.goto("/auth/login");
    await page.fill('input[name="username"]', "mdata");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');
    await expect(page).toHaveURL(/\/dashboard/);

    // Navigate to Line master
    await page.goto("/studio/master/lines");
    await expect(page.locator("h1")).toHaveText("Line");

    // CREATE: add new test line
    await page.fill('input[name="line"]', testLineName);
    await page.click('button[type="submit"]:has-text("Add")');

    const createToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(createToast).toBeVisible();
    await expect(createToast).toContainText("Data line berhasil di tambahkan");
    await expect(page.getByText(testLineName)).toBeVisible();

    // UPDATE: toggle display
    const row = page.locator("tr", { hasText: testLineName });
    const toggleCheckbox = row.locator('input[type="checkbox"]');
    await toggleCheckbox.click();

    const updateToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(updateToast).toBeVisible();
    await expect(updateToast).toContainText("Display line berhasil di update");

    // DELETE: remove test line
    const deleteBtn = row.getByRole("button", { name: /Hapus|Delete/i });
    await deleteBtn.click();

    const deleteToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(deleteToast).toBeVisible();
    await expect(deleteToast).toContainText("Data line berhasil di hapus");

    // Verify row is gone
    await expect(page.getByText(testLineName)).not.toBeVisible();
  });

  test("3. executes real Auth Production PIN CRUD on local database", async ({ page }) => {
    // Authenticate
    await page.goto("/auth/login");
    await page.fill('input[name="username"]', "mdata");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');
    await expect(page).toHaveURL(/\/dashboard/);

    // Navigate to PIN page
    await page.goto("/studio/system/pins/create");
    await expect(page.locator("h1")).toHaveText("Auth Production");

    // CREATE: open modal and submit
    await page.getByRole("button", { name: "Create" }).click();
    await page.fill('dialog input[name="pin"]', testPinValue);
    await page.fill('dialog input[name="date"]', "2026-12-01");
    await page.click('dialog button[type="submit"]:has-text("Simpan")');

    const createToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(createToast).toBeVisible();
    await expect(page.getByText(testPinValue)).toBeVisible();

    // DELETE: confirmation dialog
    const row = page.locator("tr", { hasText: testPinValue });
    await row.getByRole("button", { name: /Hapus|Delete/i }).click();

    const confirmDialog = page.locator("dialog[open]");
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.locator('button:has-text("Delete")').click();

    const deleteToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(deleteToast).toBeVisible();
    await expect(page.getByText(testPinValue)).not.toBeVisible();

    // Ensure active PIN for 2026-11-12 is 12345 for supervisor PIN modals
    await page.getByRole("button", { name: "Create" }).click();
    await page.fill('dialog input[name="pin"]', "12345");
    await page.fill('dialog input[name="date"]', "2026-11-12");
    await page.click('dialog button[type="submit"]:has-text("Simpan")');
    await expect(page.locator('[role="alert"][title="Sukses"]')).toBeVisible();
  });

  test("4. executes real Model CRUD on local database", async ({ page }) => {
    // Authenticate
    await page.goto("/auth/login");
    await page.fill('input[name="username"]', "mdata");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');
    await expect(page).toHaveURL(/\/dashboard/);

    // CREATE: navigate to create model page
    await page.goto("/studio/master/models/create");
    await expect(page.locator("h1")).toHaveText("Tambah Model");

    // Select category and unit type from custom dropdown comboboxes
    const productCombobox = page.getByRole("combobox", { name: "Product" });
    await expect(productCombobox).toBeEnabled();
    await productCombobox.click();
    await page.getByRole("option", { name: "AC", exact: true }).click();

    const unitCombobox = page.getByRole("combobox", { name: "Unit type" });
    await expect(unitCombobox).toBeVisible();
    await unitCombobox.click();
    await page.getByRole("option", { name: "IDU", exact: true }).click();

    await page.fill('input[name="brand"]', "TESTBRAND");
    await page.fill('input[name="model"]', testModelName);
    await page.fill('input[name="pk"]', "1.5");

    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page).toHaveURL(/\/model\?alert=/);
    const createToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(createToast).toBeVisible();

    // Search created model
    const searchInput = page.getByPlaceholder(/search|cari/i);
    await searchInput.fill(testModelName);
    await searchInput.press("Enter");
    await expect(page.locator("table").getByText(testModelName)).toBeVisible();

    // VIEW DETAIL — opens as a modal (the model detail has no page anymore)
    const row = page.locator("tr", { hasText: testModelName });
    await row.getByRole("button", { name: "Detail" }).click();

    const detailModal = page.locator("dialog[open]");
    await expect(detailModal).toBeVisible();
    await expect(detailModal).toContainText(testModelName);
    await detailModal.getByRole("button", { name: /Close|Tutup/i }).click();
    await expect(detailModal).toBeHidden();

    // DELETE: from the table row
    const listRow = page.locator("tr", { hasText: testModelName });
    await listRow.getByRole("button", { name: /Hapus|Delete/i }).click();

    const confirmModal = page.locator("dialog[open]");
    await expect(confirmModal).toBeVisible();
    await confirmModal.locator('button:has-text("Delete")').click();

    const deleteToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(deleteToast).toBeVisible();
    await expect(listRow).toBeHidden();
  });

  test("5. executes real User CRUD on local database", async ({ page }) => {
    const testUsername = `user_live_${Date.now()}`;

    // Authenticate
    await page.goto("/auth/login");
    await page.fill('input[name="username"]', "mdata");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');
    await expect(page).toHaveURL(/\/dashboard/);

    // Navigate to User dashboard
    await page.goto("/studio/master/users");
    await expect(page.locator("h1")).toHaveText("User");

    // CREATE: open modal and submit form without leaving the page
    await page.getByRole("button", { name: "Tambah" }).click();
    const createModal = page.locator("dialog[open]");
    await expect(createModal.getByRole("heading", { name: "Tambah User" })).toBeVisible();
    await expect(page).toHaveURL(/\/master\/users$/);

    await createModal.locator('input[name="username"]').fill(testUsername);

    const roleCombobox = createModal.getByRole("combobox", { name: "Peran Pengguna" });
    await roleCombobox.click();
    await page.getByRole("option", { name: "User", exact: true }).click();
    await createModal.locator('select[name="departement"]').selectOption("IT");

    await createModal.locator('input[name="fullname"]').fill("Operator Live Test");
    await createModal.locator('input[name="password"]').fill("CustomPassword42!");
    await createModal.locator('button[type="submit"]:has-text("Simpan")').click();

    await expect(page).toHaveURL(/\/master\/users$/);
    const createToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(createToast).toBeVisible();
    await expect(createToast).toContainText("user berhasil di tambahkan");

    // DELETE: find user in table and delete
    const row = page.locator("tr", { hasText: testUsername });
    await row.getByRole("button", { name: /Hapus|Delete/i }).click();

    const confirmModal = page.locator("dialog[open]");
    await expect(confirmModal).toBeVisible();
    await confirmModal.locator('button:has-text("Delete")').click();

    await expect(page).toHaveURL(/\/master\/users$/);
    const deleteToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(deleteToast).toBeVisible();
    await expect(deleteToast).toContainText(/User berhasil di hapus/i);
  });

  test("6. executes real BOM List CRUD on local database", async ({ page }) => {
    // Authenticate
    await page.goto("/auth/login");
    await page.fill('input[name="username"]', "mdata");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');
    await expect(page).toHaveURL(/\/dashboard/);

    const testBomOrder = `ODF_${Date.now()}`;
    const testBomPo = `PO_${Date.now()}`;

    // CREATE: navigate to bomlist create page
    await page.goto("/studio/master/bomlists/create");
    await expect(page.locator("h1")).toHaveText("Tambah Bomlist");

    // Use existing master model in database
    await page.fill('input[name="model"]', "AS05E2KCA");
    await page.fill('input[name="order_number"]', testBomOrder);
    await page.fill('input[name="po_number"]', testBomPo);
    await page.fill('input[name="sn"]', "SNBOM");
    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page).toHaveURL(/\/bomlists\?alert=/);
    const createToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(createToast).toBeVisible();

    // READ in table
    const searchInput = page.getByPlaceholder(/search|cari/i);
    await searchInput.fill(testBomOrder);
    await searchInput.press("Enter");
    await expect(page.locator("table").getByText(testBomOrder)).toBeVisible();

    // VIEW DETAIL (read-only)
    const row = page.locator("tr", { hasText: testBomOrder });
    await row.getByRole("link", { name: "Detail" }).click();

    await expect(page).toHaveURL(/\/master\/bomlists\//);
    await expect(page.locator("h1")).toHaveText("Detail Bomlist");
    await expect(page.getByText(testBomOrder)).toBeVisible();
    await page.goBack();

    // DELETE from the table with supervisor PIN (12345)
    await expect(page.locator("table").getByText(testBomOrder)).toBeVisible();
    const deleteBtn = row.getByRole("button", { name: /Hapus|Delete/i });
    await deleteBtn.click();

    const confirmModal = page.locator("#my_modal_5");
    await expect(confirmModal).toBeVisible();
    await confirmModal.locator('button:has-text("Delete")').click();

    // PIN modal
    const pinInput = page.locator('dialog input[name="pin"]');
    await expect(pinInput).toBeVisible();
    await pinInput.fill("12345");
    await page.click('dialog button[type="submit"]:has-text("Submit")');

    await expect(page).toHaveURL(/\/bomlists\?alert=/);
    const deleteToast = page.locator('[role="alert"][title="Sukses"]');
    await expect(deleteToast).toBeVisible();
  });

  test("7. executes complete live factory production workflow: Line -> Model -> BOM -> Registration -> Scan Barcode -> History Edit/Delete -> Upload Excel", async ({ page }) => {
    // Authenticate with operator who has clean registration state
    await page.goto("/auth/login");
    await page.fill('input[name="username"]', "test_operator_live");
    await page.fill('input[name="password"]', "gasjaya123");
    await page.click('button[type="submit"]:has-text("Masuk")');
    await expect(page).toHaveURL(/\/dashboard/);

    const ts = Date.now();
    const liveLine = `LINE_PROD_${ts}`;
    const liveModel = `MD_PROD_${ts}`;
    const liveOrder = `ORD_${ts}`;
    const livePo = `PO_${ts}`;
    const liveSnPrefix = `SNPROD${ts.toString().slice(-4)}`;
    const liveSn1 = `${liveSnPrefix}0001`;
    const liveSn2 = `${liveSnPrefix}0002`;
    const liveSn3 = `${liveSnPrefix}0003`;

    // 1. Create real master line
    await page.goto("/studio/master/lines");
    await page.fill('input[name="line"]', liveLine);
    await page.click('button[type="submit"]:has-text("Add")');
    await expect(page.locator('[role="alert"][title="Sukses"]')).toBeVisible();

    // 2. Create real master model
    await page.goto("/studio/master/models/create");
    const productCombobox = page.getByRole("combobox", { name: "Product" });
    await expect(productCombobox).toBeEnabled();
    await productCombobox.click();
    await page.getByRole("option", { name: "AC", exact: true }).click();

    const unitCombobox = page.getByRole("combobox", { name: "Unit type" });
    await expect(unitCombobox).toBeVisible();
    await unitCombobox.click();
    await page.getByRole("option", { name: "IDU", exact: true }).click();

    await page.fill('input[name="brand"]', "FACTORY_LIVE");
    await page.fill('input[name="model"]', liveModel);
    await page.fill('input[name="pk"]', "1");
    await page.click('button[type="submit"]:has-text("Save")');
    await expect(page).toHaveURL(/\/model\?alert=/);

    // 3. Create real BOM
    await page.goto("/studio/master/bomlists/create");
    await page.fill('input[name="model"]', liveModel);
    await page.fill('input[name="order_number"]', liveOrder);
    await page.fill('input[name="po_number"]', livePo);
    await page.fill('input[name="sn"]', liveSn1);
    await page.click('button[type="submit"]:has-text("Save")');
    await expect(page).toHaveURL(/\/bomlists\?alert=/);

    // 4. Create real Registration (registscan)
    await page.goto("/studio/manage/scannings");
    const existingRow = page.locator("tbody tr").first();
    if (await existingRow.isVisible().catch(() => false)) {
      const detailBtn = existingRow.getByRole("link", { name: "Detail" });
      if (await detailBtn.isVisible().catch(() => false)) {
        await detailBtn.click();
        await page.getByRole("button", { name: /Hapus|Delete/i }).click();
        await page.locator("dialog[open]").locator('button:has-text("Delete")').click();
        await page.waitForURL(/\/scannings\?alert=/);
      }
    }

    await page.goto("/studio/manage/scannings/create");
    await expect(page.locator("h1")).toHaveText(/Tambah (Record|Registrasi|Scanning)/i);

    // Fill model via the master-row select (unit type rides along with the row)
    const modelSelectReg = page.getByRole("combobox", { name: "Model" });
    await modelSelectReg.click();
    await page.getByRole("option", { name: new RegExp(`^${liveModel}`) }).click();
    // Fill line
    await page.fill('input[name="subline"]', liveLine);
    // Fill batch
    await page.fill('input[name="order_number"]', liveOrder);
    // Fill po
    await page.fill('input[name="po_number"]', livePo);
    // Fill plan and shift
    await page.fill('input[name="plan"]', "50");
    await page.fill('input[name="shift"]', "1");
    // Fill sn formula/prefix with liveSn1 length
    await page.fill('input[name="sn"]', liveSn1);

    // Submit registration
    await page.click('button[type="submit"]:has-text("Save")');
    await expect(page).toHaveURL(/\/scannings\?alert=/);
    await expect(page.locator('[role="alert"][title="Sukses"]')).toBeVisible();

    // 5. Find registration and click "Scan" button
    const regRow = page.locator("tr", { hasText: liveOrder });
    await expect(regRow).toBeVisible();
    await regRow.getByRole("button", { name: "Scan" }).click();

    // 6. Verifies /scannings/scan/{id} page loads live registration from DB
    await expect(page).toHaveURL(/\/scannings\/scan/);
    const registId = page.url().split("/").pop();
    await expect(page.locator("h1")).toHaveText("Scanning");
    await expect(page.getByText(liveOrder)).toBeVisible();
    await expect(page.getByText(liveModel)).toBeVisible();

    // 7. Perform real Barcode Scan (SN 1)
    const snInput = page.locator('input[name="sn"]');
    await expect(snInput).toBeFocused();
    await snInput.fill(liveSn1);
    await page.click('button[type="submit"]:has-text("Save")');

    // Verify success feedback and live progress count in DB
    await expect(page.getByRole("heading", { name: "Scan berhasil" })).toBeVisible();
    await expect(page.getByText("1 / 50")).toBeVisible();

    // 8. Test double scan rejection on live database
    await snInput.fill(liveSn1);
    await page.click('button[type="submit"]:has-text("Save")');
    await expect(page.getByRole("heading", { name: "Scan gagal" })).toBeVisible();
    await expect(page.getByText(/Double scan|sudah pernah/i)).toBeVisible();

    // 9. Check /scannings/history/{id}
    await page.goto(`/studio/manage/scannings/history/${registId}`);
    await expect(page.locator("h1")).toHaveText("Riwayat Scanning");
    await expect(page.getByText(liveSn1).first()).toBeVisible();

    // Export test
    await page.getByRole("button", { name: "Export" }).click();

    // Delete scan record with supervisor PIN
    const histRow = page.locator("tr", { hasText: liveSn1 });
    await histRow.getByRole("button", { name: /Hapus|Delete/i }).click();

    const confirmDelModal = page.locator("#my_modal_5");
    await expect(confirmDelModal).toBeVisible();
    await confirmDelModal.locator('button:has-text("Delete")').click();

    const pinInput = page.locator('dialog input[name="pin"]');
    await expect(pinInput).toBeVisible();
    await pinInput.fill("12345");
    await page.click('dialog button[type="submit"]:has-text("Submit")');

    await expect(page).toHaveURL(
      new RegExp(`/manage/scannings/history/${registId}\\?alert=`),
    );
    await expect(page.locator('[role="alert"][title="Sukses"]')).toBeVisible();

    // 10. Test real batch Excel upload (/upload/production)
    await page.goto("/studio/upload/production");
    await expect(page.locator("h1")).toHaveText("Upload Production");

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ["sn", "sn_motor"],
      [liveSn2, "MOT002"],
      [liveSn3, "MOT003"],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const xlsxBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    await page.locator('input[type="file"]').setInputFiles({
      name: "batch-prod.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: xlsxBuffer,
    });

    const uploadAllBtn = page.getByRole("button", { name: "Impor Semua" });
    await expect(uploadAllBtn).toBeVisible();
    await uploadAllBtn.click();

    await expect(page.getByText("Semua data berhasil diupload")).toBeVisible();

    // 11. Cleanup registration
    await page.goto("/studio/manage/scannings");
    const cleanupRegRow = page.locator("tr", { hasText: liveOrder });
    await cleanupRegRow.getByRole("link", { name: "Detail" }).click();
    await expect(page.locator("h1")).toHaveText(/Detail (Record|Registrasi) Scan/i);
    await page.getByRole("button", { name: /Hapus|Delete/i }).click();
    const confirmRegDelete = page.locator("dialog[open]");
    await expect(confirmRegDelete).toBeVisible();
    await confirmRegDelete.locator('button:has-text("Delete")').click();
    await expect(page).toHaveURL(/\/scannings\?alert=/);
  });
});
