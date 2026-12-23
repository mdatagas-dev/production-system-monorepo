import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/users?*", route => route.fulfill({ json: { data: [] } }));
});

test.describe("Registscan CRUD and Navigation Flow", () => {
  const mockCategories = {
    data: {
      "Air Conditioner": ["IDU", "ODU"],
    },
  };

  const mockModels = {
    data: [{ id: "m1", model: "TAC-09CSD", unit_type: "IDU", product: "Air Conditioner" }],
  };

  const mockLines = {
    data: [{ id: "l1", line: "LINE 1", display: true }],
  };

  const mockBomlist = {
    data: [
      {
        id: "b1",
        model: "TAC-09CSD",
        order_number: "BATCH-001",
        po_number: "PO-001",
        sn: "SN123",
      },
    ],
  };

  const mockRegistItem = {
    id: "reg-1",
    index: 1,
    timestamps: "2026-11-12T08:00:00.000Z",
    model: "TAC-09CSD",
    unit_type: "IDU",
    order_number: "BATCH-001",
    po_number: "PO-001",
    subline: "LINE 1",
    plan: 100,
    total: 25,
    shift: "1",
    use_scale: true,
    is_rework: false,
    sn: "SN123",
  };

  const mockRegistList = {
    total: 1,
    totalPages: 1,
    data: [mockRegistItem],
  };

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ id: "user-1", username: "superuser", depart: "IT", roleuser: "superuser" })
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
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockModels),
      });
    });

    await page.route("**/api/line*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockLines),
      });
    });

    await page.route("**/api/bomlist?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockBomlist),
      });
    });

    await page.route("**/api/registscan/checkregist*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    });

    await page.route("**/api/rdps/scan*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          validation: [{ id: "val-1", label: "Model", value: "TAC-09CSD" }],
          total: 10,
          last: "-",
          bomlist: [],
        }),
      });
    });

    await page.route("**/api/registscan?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockRegistList),
      });
    });
  });

  test("reads registscan list and navigates to scanprod and history via action buttons", async ({ page }) => {
    await page.goto("/studio/manage/scannings");

    await expect(page.locator("h1")).toHaveText("Pemindaian");
    await expect(page.locator("table").getByText("TAC-09CSD")).toBeVisible();
    await expect(page.getByText("BATCH-001")).toBeVisible();

    // Click Scan button -> navigates to /scannings/scan/{id}
    await page.getByRole("button", { name: "Scan" }).click();
    await expect(page).toHaveURL(/\/scannings\/scan\/reg-1/);
    await expect(page.getByRole("button", { name: "Hubungkan Andon" })).toBeVisible();

    // The console syncs the URL id into sessionStorage for /upload/production.
    const scanSession = await page.evaluate(() => sessionStorage.getItem("id_regist"));
    expect(scanSession).toBe("reg-1");

    await page.route("**/api/rdps/history?*", route =>
      route.fulfill({ json: { data: [], total: 0, totalPages: 1 } }));
    // Return to registscan and click Riwayat -> navigates to /scannings/history/{id}
    await page.goto("/studio/manage/scannings");
    await page.getByRole("button", { name: "Riwayat" }).click();
    await expect(page).toHaveURL(/\/manage\/scannings\/history\/reg-1/);
  });

  test("creates a new registration scan record", async ({ page }) => {
    let submitted;
    await page.route("**/api/registscan/post", async (route) => {
      submitted = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Data Successfuly saved" }),
      });
    });

    await page.goto("/studio/manage/scannings");
    await page.getByRole("link", { name: "Tambah" }).click();

    await expect(page).toHaveURL(/\/manage\/scannings\/create/);
    await expect(page.locator("h1")).toHaveText("Tambah Pemindaian");

    // Model dipilih dari baris master (nama + badge unit type) — tidak ada
    // lagi input "Unit type" terpisah.
    const modelSelect = page.getByRole("combobox", { name: "Model" });
    await modelSelect.click();
    await page.getByRole("option", { name: "TAC-09CSD IDU" }).click();
    await page.fill('input[name="subline"]', "LINE 1");
    await page.getByRole("combobox", { name: "BOM", exact: true }).click();
    await page.getByRole("option", { name: "Batch BATCH-001 · PO PO-001", exact: true }).click();
    await expect(page.locator('input[name="order_number"]')).toHaveValue("BATCH-001");
    await expect(page.locator('input[name="po_number"]')).toHaveValue("PO-001");
    await expect(page.locator('input[name="order_number"]')).toHaveAttribute("type", "hidden");
    await expect(page.locator('input[name="po_number"]')).toHaveAttribute("type", "hidden");
    const scale = page.locator('input[name="use_scale"]');
    await expect(scale).not.toBeChecked();
    await scale.check();
    await page.fill('input[name="plan"]', "50");
    await page.fill('input[name="shift"]', "1");

    await page.click('button[type="submit"]:has-text("Simpan")');

    await expect(page).toHaveURL(/\/scannings\?alert=/);
    expect(submitted).toMatchObject({ use_scale: true, model: "TAC-09CSD", order_number: "BATCH-001", po_number: "PO-001" });
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Data Successfuly saved");
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    test(`refrigerant line keeps registration fields and scans configured samples at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route("**/api/line*", route => route.fulfill({ json: { data: [{ id: "refrigerant", line: "LINE ODU REFRIGERANT" }] } }));
      await page.route("**/api/model?*", route => route.fulfill({ json: { data: [{ id: "odu", model: "TAC-09CSD", unit_type: "ODU", product: "Air Conditioner" }] } }));
      let submitted;
      await page.route("**/api/registscan/post", route => {
        submitted = route.request().postDataJSON();
        return route.fulfill({ json: { message: "Saved" } });
      });
      await page.goto("/studio/manage/scannings/create");
      await page.getByRole("combobox", { name: "Model" }).click();
      await page.getByRole("option", { name: "TAC-09CSD ODU" }).click();
      const line = page.locator('input[name="subline"]');
      await line.fill("REFRIGERANT");
      await page.getByText("LINE ODU REFRIGERANT", { exact: true }).click();
      const sn = page.getByRole("textbox", { name: "Serial Number" });
      await expect(sn).toBeVisible();
      await expect(sn).not.toHaveAttribute("required", "");
      for (const name of ["pcb_odu", "sn_motor", "frame_pcb", "sn_carton", "sn_accessories"]) {
        await expect(page.locator(`input[name="${name}"]`)).toBeVisible();
      }
      await line.fill("LINE 1");
      await expect(page.locator('input[name="pcb_odu"]')).toBeVisible();
      await line.fill("line odu refrigerant");
      await page.getByRole("combobox", { name: "BOM", exact: true }).click();
      await page.getByRole("option", { name: "Batch BATCH-001 · PO PO-001", exact: true }).click();
      await page.locator('input[name="plan"]').fill("50");
      await page.locator('input[name="shift"]').fill("1");
      await sn.fill("SN1234");
      await page.keyboard.press("Tab");
      await page.getByRole("button", { name: "Simpan", exact: true }).click();
      await expect(page).toHaveURL(/scannings\?alert=/);
      expect(submitted).toMatchObject({ sn: "SN1234", subline: "line odu refrigerant" });
      expect(submitted.pcb_odu || "").toBe("");
      let registration = { id: "refrigerant", subline: "LINE ODU REFRIGERANT", sn: "SN1234", plan: 50 };
      await page.route("**/rdps/scan", route => route.fulfill({ json: {
        validation: registration, total: 0, last: null, weight_spec: null, bomlist: [],
      } }));
      await page.goto("/studio/manage/scannings/scan/refrigerant");
      await expect(page.locator('#form-scan input[name="sn"]')).toBeVisible();
      await expect(page.locator('#form-scan input:not([type="hidden"])')).toHaveCount(1);
      registration = { ...registration, sn_motor: "MT1234" };
      await page.reload();
      await expect(page.locator('#form-scan input[name="sn_motor"]')).toBeVisible();
      await expect(page.locator('#form-scan input:not([type="hidden"])')).toHaveCount(2);
    });
  }

  test("distinguishes PO numbers, searches, and clears BOM when model changes", async ({ page }) => {
    await page.route("**/api/model?*", route => route.fulfill({ json: { data: [
      ...mockModels.data,
      { id: "m2", model: "OTHER", unit_type: "IDU" },
    ] } }));
    await page.route("**/api/bomlist?*", route => route.fulfill({ json: { data: [
      ...mockBomlist.data,
      { ...mockBomlist.data[0], id: "b2", po_number: "PO-002" },
      { ...mockBomlist.data[0], id: "b3" },
    ] } }));
    await page.goto("/studio/manage/scannings/create");
    const bom = page.getByRole("combobox", { name: "BOM", exact: true });
    await expect(bom).toBeDisabled();
    await page.getByRole("combobox", { name: "Model", exact: true }).click();
    await page.getByRole("option", { name: "TAC-09CSD IDU" }).click();
    await bom.click();
    await expect(page.getByRole("option")).toHaveCount(2);
    await bom.fill("PO-002");
    await bom.press("Enter");
    await expect(page.locator('input[name="order_number"]')).toHaveValue("BATCH-001");
    await expect(page.locator('input[name="po_number"]')).toHaveValue("PO-002");
    await page.getByRole("combobox", { name: "Model", exact: true }).click();
    await page.getByRole("option", { name: "OTHER IDU" }).click();
    await expect(bom).toBeDisabled();
    await expect(page.locator('input[name="order_number"]')).toHaveValue("");
    await expect(page.locator('input[name="po_number"]')).toHaveValue("");
    await expect(page.getByText(/Belum ada BOM/)).toBeVisible();
  });

  test("loads BOMs beyond the first page on a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/bomlist?*", route => {
      const pageNumber = new URL(route.request().url()).searchParams.get("page");
      return route.fulfill({ json: { totalPages: 2, data: pageNumber === "2"
        ? mockBomlist.data : [{ ...mockBomlist.data[0], id: "other", model: "OTHER" }] } });
    });
    await page.goto("/studio/manage/scannings/create");
    await page.getByRole("combobox", { name: "Model", exact: true }).click();
    await page.getByRole("option", { name: "TAC-09CSD IDU" }).click();
    await page.getByRole("combobox", { name: "BOM", exact: true }).click();
    await page.getByRole("option", { name: "Batch BATCH-001 · PO PO-001" }).click();
    await expect(page.locator('input[name="po_number"]')).toHaveValue("PO-001");
  });

  test("shows a load error instead of allowing a free-text batch", async ({ page }) => {
    await page.route("**/api/bomlist?*", route => route.fulfill({ status: 500, json: { error: "Unavailable" } }));
    await page.goto("/studio/manage/scannings/create");
    await expect(page.getByText("Gagal memuat BOM. Muat ulang halaman.")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "BOM", exact: true })).toBeDisabled();
  });

  test("edits an existing registration record", async ({ page }) => {
    let submitted;
    await page.route("**/api/registscan/edit/reg-1", async (route) => {
      submitted = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "Data berhasil di update" }),
      });
    });

    await page.goto("/studio/manage/scannings/edit/reg-1");

    await expect(page.locator("h1")).toHaveText("Ubah Pemindaian");
    // Baris master TAC-09CSD IDU terpilih otomatis dari data tersimpan.
    await expect(page.getByRole("combobox", { name: "Model" })).toContainText(
      "TAC-09CSD",
    );
    await expect(page.locator('input[name="model"]')).toHaveValue("TAC-09CSD");
    await expect(page.locator('input[name="unit_type"]')).toHaveValue("IDU");

    await expect(page.getByRole("combobox", { name: "BOM", exact: true })).toContainText("Batch BATCH-001 · PO PO-001");
    const scale = page.locator('input[name="use_scale"]');
    await expect(scale).toBeChecked();
    await scale.uncheck();
    await page.fill('input[name="plan"]', "120");
    await page.click('button[type="submit"]:has-text("Simpan")');

    await expect(page).toHaveURL(/\/scannings\?alert=/);
    const toast = page.locator('[role="alert"][title="Sukses"]');
    await expect(toast).toBeVisible();
    expect(submitted.use_scale).toBe(false);
    await expect(toast).toContainText("Data berhasil di update");
  });

  test("views read-only detail page with only the back action", async ({ page }) => {
    await page.goto("/studio/manage/scannings/reg-1");

    await expect(page.locator("h1")).toHaveText("Detail Pemindaian");
    await expect(page.getByText("BATCH-001")).toBeVisible();
    await expect(page.getByText("PO-001")).toBeVisible();

    // Action row was removed: no delete/edit/scan/history buttons, only back.
    await expect(page.getByRole("button", { name: /Hapus|Delete/i })).toHaveCount(0);
    await expect(page.getByText("Kembali")).toBeVisible();
  });
});

test.describe("Regist scan PCB field visibility by model unit type", () => {
  const mockModels = {
    data: [
      { id: "m1", model: "AN05CDG", unit_type: "IDU", product: "Air Conditioner" },
      { id: "m2", model: "AN05CDG", unit_type: "ODU", product: "Air Conditioner" },
      { id: "m3", model: "WM-10", unit_type: null, product: "Washing Machine" },
    ],
  };

  const mockRegistItem = {
    id: "reg-1",
    index: 1,
    timestamps: "2026-11-12T08:00:00.000Z",
    model: "AN05CDG",
    unit_type: "IDU",
    order_number: "BATCH-001",
    po_number: "PO-001",
    subline: "LINE 1",
    plan: 100,
    total: 25,
    shift: "1",
    is_rework: false,
    sn: "SN123",
    pcb_idu: "IDU01",
  };

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ id: "user-1", username: "superuser", depart: "IT", roleuser: "superuser" })
      );
    });

    await page.route("**/api/meta/categories", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { "Air Conditioner": ["IDU", "ODU"] } }),
      });
    });
    await page.route("**/api/model?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockModels),
      });
    });
    await page.route("**/api/line*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [{ id: "l1", line: "LINE 1", display: true }] }),
      });
    });
    await page.route("**/api/bomlist?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [{ id: "b1", model: "AN05CDG", order_number: "BATCH-001" }] }),
      });
    });
    await page.route("**/api/registscan/checkregist*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    });
    await page.route("**/api/registscan?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ total: 1, totalPages: 1, data: [mockRegistItem] }),
      });
    });
  });

  test("toggles PCB IDU/ODU fields based on the chosen model row", async ({ page }) => {
    await page.goto("/studio/manage/scannings/create");

    // Before anything is picked, no PCB field is hidden.
    await expect(page.locator('input[name="pcb_idu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_odu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_wm"]')).toBeVisible();
    // Unit type rides along in the Model select — no standalone input.
    await expect(page.locator('select[name="unit_type"]')).toHaveCount(0);

    const modelSelect = page.getByRole("combobox", { name: "Model" });
    await modelSelect.click();
    await page.getByRole("option", { name: "AN05CDG IDU" }).click();
    await expect(page.locator('input[name="pcb_idu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_odu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_wm"]')).toHaveCount(0);
    await expect(page.locator('input[name="unit_type"]')).toHaveValue("IDU");

    await modelSelect.click();
    await page.getByRole("option", { name: "AN05CDG ODU" }).click();
    await expect(page.locator('input[name="pcb_idu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_odu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_wm"]')).toHaveCount(0);
    await expect(page.locator('input[name="unit_type"]')).toHaveValue("ODU");
  });

  test("hides PCB IDU and PCB ODU for a model without unit split (Washing Machine)", async ({ page }) => {
    await page.goto("/studio/manage/scannings/create");

    await page.getByRole("combobox", { name: "Model" }).click();
    await page.getByRole("option", { name: "WM-10", exact: true }).click();

    await expect(page.locator('input[name="pcb_idu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_odu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_wm"]')).toBeVisible();
    // No unit_type key is sent for a model without unit split (as before).
    await expect(page.locator('input[name="unit_type"]')).toHaveCount(0);
  });

  test("edit form shows only the stored unit type's PCB field", async ({ page }) => {
    await page.goto("/studio/manage/scannings/edit/reg-1");

    await expect(page.getByRole("combobox", { name: "Model" })).toContainText(
      "AN05CDG",
    );
    await expect(page.locator('input[name="unit_type"]')).toHaveValue("IDU");
    await expect(page.locator('input[name="pcb_idu"]')).toBeVisible();
    await expect(page.locator('input[name="pcb_idu"]')).toHaveValue("IDU01");
    await expect(page.locator('input[name="pcb_odu"]')).toHaveCount(0);
    await expect(page.locator('input[name="pcb_wm"]')).toHaveCount(0);
  });
});
