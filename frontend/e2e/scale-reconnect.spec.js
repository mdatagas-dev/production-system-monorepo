import { test, expect } from "@playwright/test";

test("scale reconnects after refresh without a chooser and respects manual disconnect", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lang", "id");
    localStorage.setItem("user", JSON.stringify({ roleuser: "ppc", fullname: "Operator" }));
    const increment = key => sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) || 0) + 1));
    const scale = {
      getInfo: () => ({ usbVendorId: 0x067b, usbProductId: 0x23a3 }),
      async open() {
        increment("scale.opens");
        this.readable = new ReadableStream({
          start: controller => {
            this.timer = setInterval(() => controller.enqueue(new TextEncoder().encode(`US,NT,+ ${window.testWeight || "10.0000"}kg\r\n`)), 100);
          },
          cancel: () => clearInterval(this.timer),
        });
      },
      async close() { clearInterval(this.timer); this.readable = null; },
    };
    const andon = {
      getInfo: () => ({ usbVendorId: 0x2341, usbProductId: 0x0043 }),
      async open() { increment("andon.opens"); throw new Error("Wrong device"); },
    };
    const serial = new EventTarget();
    serial.getPorts = async () => sessionStorage.getItem("scale.authorized") ? [andon, scale] : [andon];
    serial.requestPort = async () => {
      increment("scale.prompts");
      sessionStorage.setItem("scale.authorized", "true");
      return scale;
    };
    Object.defineProperty(navigator, "serial", { configurable: true, value: serial });
  });
  await page.route("**/rdps/scan", route => route.fulfill({ json: {
    validation: { id: "reg-reconnect", sn: "UNIT", model: "TAC", unit_type: "IDU", order_number: "ORDER-1", subline: "LINE 1", plan: 100 },
    total: 0, last: null, bomlist: [], weight_spec: { min: 9, max: 11, unit: "kg", freshness_ms: 2000, revision: 1 },
  } }));
  await page.goto("/studio/manage/scannings/scan/reg-reconnect");
  await page.getByRole("button", { name: "Hubungkan timbangan", exact: true }).click();
  const weight = page.getByRole("region", { name: "Cek berat" }).getByRole("status");
  await expect(weight).toHaveText("10.0000 kg");
  await expect(page.getByText("Sampel valid 3/3 · Siap disimpan")).toBeVisible();
  await page.evaluate(() => { window.testWeight = "12.0000"; });
  await expect(weight).toHaveText("12.0000 kg");
  await page.waitForTimeout(2200);
  await expect(page.getByText("Berat terkunci 10.0000 kg")).toBeVisible();
  await page.evaluate(() => { window.testWeight = "0.0000"; });
  await expect(page.getByText("Sampel valid 0/3")).toBeVisible();
  for (const opens of [2, 3]) {
    await page.reload();
    await expect(page.getByRole("button", { name: "Putuskan timbangan", exact: true })).toBeVisible();
    await expect(weight).toHaveText("10.0000 kg");
    expect(await page.evaluate(() => Number(sessionStorage.getItem("scale.opens")))).toBe(opens);
    expect(await page.evaluate(() => Number(sessionStorage.getItem("scale.prompts")))).toBe(1);
    expect(await page.evaluate(() => sessionStorage.getItem("andon.opens"))).toBeNull();
  }
  await page.getByRole("button", { name: "Putuskan timbangan", exact: true }).click();
  await expect(weight).toHaveText("Menunggu timbangan");
  await page.reload();
  await expect(page.getByRole("button", { name: "Hubungkan timbangan", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("scale.opens"))).toBe("3");
});
