import { test, expect } from "@playwright/test";
import * as XLSX from "sheetjs-style";

test.describe("Impor Excel Production Batch Flow", () => {
  const mockRegistration = {
    validation: {
      id: "reg-1",
      model: "TAC-09CSD",
      is_rework: false,
    },
  };

  test("shows error alert when opened without active registration session", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "superuser", depart: "IT", roleuser: "superuser" })
      );
      sessionStorage.removeItem("id_regist");
    });

    await page.goto("/studio/upload/production");
    await expect(page.getByText("Pilih registrasi dulu dari halaman Scanning")).toBeVisible();
  });

  test("loads registration header and processes excel file batch upload", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "superuser", depart: "IT", roleuser: "superuser" })
      );
      sessionStorage.setItem("id_regist", "reg-1");
    });

    await page.route("**/api/rdps/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockRegistration),
      });
    });

    await page.route("**/api/rdps/post", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "OK" }),
      });
    });

    await page.goto("/studio/upload/production");

    await expect(page.locator("h1")).toHaveText("Impor Excel Production");

    // File input is ready
    const fileInput = page.locator('input[type="file"]');
    await expect(fileInput).toBeEnabled();

    // Set file input with real XLSX buffer
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ["sn", "sn_motor"],
      ["SN001", "MOT001"],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const xlsxBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    await fileInput.setInputFiles({
      name: "data.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: xlsxBuffer,
    });

    // Preview table populated and Upload button appears
    const uploadBtn = page.getByRole("button", { name: "Impor Semua" });
    await expect(uploadBtn).toBeVisible();
    await expect(page.locator("table").getByText("SN001")).toBeVisible();

    // Trigger upload
    await uploadBtn.click();

    // Verify completion alert
    await expect(page.getByText("Semua data berhasil diimpor")).toBeVisible();
  });
});
