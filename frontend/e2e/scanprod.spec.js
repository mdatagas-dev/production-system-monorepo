import { test, expect } from "@playwright/test";

test.describe("Production Scan Flow", () => {
  const mockScanInit = {
    validation: {
      id: "reg-1",
      sn: "1234567890",
      order_number: "ODF-1001",
      po_number: "PO-2002",
      model: "TAC-09CSD",
      subline: "LINE 1",
    },
    total: 25,
    last: { sn: "SN-LAST-024" },
    bomlist: [],
    weight_spec: null,
  };

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("lang", "en");
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "operator", depart: "ppc", roleuser: "user" })
      );
    });

    await page.route("**/rdps/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockScanInit),
      });
    });

    // Id registrasi datang dari URL, bukan lagi dari sessionStorage.
    await page.goto("/studio/manage/scannings/scan/reg-1");
  });

  test("renders scan page with summary stats and autofocuses first visible field", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Scanning");

    // Order Number and Last Scan summary
    await expect(page.getByText("ODF-1001")).toBeVisible();
    await expect(page.getByText("SN-LAST-024")).toBeVisible();

    // Verify the first visible input (Serial Number) receives active focus
    const snInput = page.locator('input[name="sn"]');
    await expect(snInput).toBeVisible();
    await expect(snInput).toBeFocused();
  });

  test("submits scan barcode successfully and displays success feedback", async ({ page }) => {
    await page.route("**/api/rdps/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Data scan tersimpan",
          data: { id: "scan-123" },
        }),
      });
    });

    const snInput = page.locator('input[name="sn"]');
    await snInput.fill("1234567890");
    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page.getByText("Data scan tersimpan")).toBeVisible();
  });

  test("displays error feedback on rejected scan submission", async ({ page }) => {
    await page.route("**/api/rdps/post", async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          error: "SN sudah pernah di-scan",
        }),
      });
    });

    const snInput = page.locator('input[name="sn"]');
    await snInput.fill("1234567890");
    await page.click('button[type="submit"]:has-text("Save")');

    await expect(page.getByText("SN sudah pernah di-scan")).toBeVisible();
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }]) {
    test(`shows all component failures together at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route("**/rdps/scan", route => route.fulfill({
        json: {
          ...mockScanInit,
          validation: { ...mockScanInit.validation, sn_motor: "MT1234", pcb_idu: "PC1234" },
        },
      }));
      let submissions = 0;
      await page.route("**/rdps/post", route => {
        submissions++;
        return route.fulfill({ json: { data: { id: "unexpected" } } });
      });
      await page.reload();
      await page.locator('input[name="sn"]').fill("1234567890");
      await page.locator('input[name="sn_motor"]').fill("XXXXXX");
      await page.locator('input[name="pcb_idu"]').fill("YYYYYY");
      await page.getByRole("button", { name: "Save", exact: true }).click();

      const dialog = page.getByRole("alertdialog");
      await expect(dialog.getByRole("listitem")).toHaveCount(2);
      await expect(dialog).toContainText("Motor salah");
      await expect(dialog).toContainText("PCB IDU salah");
      expect(submissions).toBe(0);
      await dialog.getByRole("button", { name: "OK", exact: true }).click();
      await expect(page.locator('input[name="sn_motor"]')).toHaveValue("XXXXXX");
      await expect(page.locator('input[name="sn"]')).toBeFocused();
    });
  }
});
