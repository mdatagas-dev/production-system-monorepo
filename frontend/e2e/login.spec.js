import { test, expect } from "@playwright/test";

test.describe("Login Flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/login");
  });

  test("renders login page with input fields and submit button", async ({ page }) => {
    await expect(page).toHaveURL(/(?<!\/studio)\/auth\/login$/);
    await expect(page.locator("h1")).toHaveText("Selamat datang kembali!");
    await expect(page.locator("#username")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();

    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeVisible();
    await expect(submitBtn).toContainText("Masuk");
  });

  test("toggles password visibility", async ({ page }) => {
    const passwordInput = page.locator("#password");
    await expect(passwordInput).toHaveAttribute("type", "password");

    const toggleBtn = page.locator('button[aria-label="Tampilkan kata sandi"]');
    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute("type", "text");

    const hideBtn = page.locator('button[aria-label="Sembunyikan kata sandi"]');
    await hideBtn.click();
    await expect(passwordInput).toHaveAttribute("type", "password");
  });

  test("shows toast notification on failed login", async ({ page }) => {
    await page.route("**/auth/login", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Username atau password salah" }),
      });
    });

    await page.fill("#username", "wronguser");
    await page.fill("#password", "wrongpass");
    await page.click('button[type="submit"]');

    const toast = page.locator('[role="alert"][title="Error"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Username atau password salah");
  });

  test("navigates to dashboard on successful login", async ({ page }) => {
    await page.route("**/auth/login", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Login successful",
          user: { username: "admin", depart: "IT", roleuser: "superuser" },
        }),
      });
    });

    await page.fill("#username", "admin");
    await page.fill("#password", "password123");
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/studio\/dashboard$/);
  });
});

test("legacy login URL redirects to the public login URL", async ({ request }) => {
  const response = await request.get("/studio/auth/login?source=bookmark", { maxRedirects: 0 });
  expect([307, 308]).toContain(response.status());
  expect(new URL(response.headers().location, response.url()).pathname).toBe("/auth/login");
  expect(new URL(response.headers().location, response.url()).search).toBe("?source=bookmark");
});

test("protected pages redirect unauthenticated users to the public login URL", async ({ page }) => {
  await page.goto("/studio/system/changelogs");
  await expect(page).toHaveURL(/(?<!\/studio)\/auth\/login$/);
  await expect(page.locator("#username")).toBeVisible();
});

test("expired sessions redirect to the public login URL", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("initialized")) {
      localStorage.setItem("user", JSON.stringify({ id: "test-user", fullname: "Admin", roleuser: "admin" }));
      sessionStorage.setItem("initialized", "true");
    }
  });
  await page.route("**/users?keyword=test-user", route => route.fulfill({ status: 401, json: { message: "Session expired" } }));
  await page.goto("/studio/system/changelogs");
  await expect(page).toHaveURL(/(?<!\/studio)\/auth\/login$/);
  expect(await page.evaluate(() => localStorage.getItem("user"))).toBeNull();
});

test("public login URL survives a mobile page reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/auth/login?source=bookmark");
  await page.reload();
  await expect(page).toHaveURL(/(?<!\/studio)\/auth\/login\?source=bookmark$/);
  await expect(page.locator("#username")).toBeVisible();
  await expect(page.locator('button[type="submit"]')).toBeVisible();
});

test("logout redirects to the public login URL", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("initialized")) {
      localStorage.setItem("user", JSON.stringify({ fullname: "Admin", roleuser: "admin" }));
      sessionStorage.setItem("initialized", "true");
    }
  });
  await page.route("**/auth/logout", route => route.fulfill({ json: { message: "Logged out" } }));
  await page.goto("/studio/system/changelogs");
  await page.getByRole("button", { name: /User menu|Menu pengguna/ }).click();
  await page.getByRole("menuitem", { name: /Logout|Keluar/ }).click();
  await expect(page).toHaveURL(/(?<!\/studio)\/auth\/login$/);
  await expect(page.locator("#username")).toBeVisible();
});
