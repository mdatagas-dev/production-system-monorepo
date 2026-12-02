import { test, expect } from "@playwright/test";

test.describe("User Management CRUD Flow", () => {
  const mockUserList = {
    total: 1,
    totalPages: 1,
    data: [
      {
        id: "user-1",
        username: "operator01",
        fullname: "Operator Satu",
        roleuser: "user", departement: "IT", section: "Support",
      },
    ],
  };

  test.beforeEach(async ({ page }) => {
    await page.route("**/users/password/*", route => route.fulfill({ json: { password: null } }));
    await page.addInitScript(() => localStorage.setItem("lang", "en"));
    await page.addInitScript(() => {
      localStorage.setItem(
        "user",
        JSON.stringify({ username: "superuser", depart: "IT", roleuser: "superuser" })
      );
    });

    await page.route("**/api/users?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockUserList),
      });
    });
  });

  test("reads users list in data table", async ({ page }) => {
    await page.goto("/studio/master/users");

    await expect(page.locator("h1")).toHaveText("User");
    await expect(page.getByRole("cell", { name: "operator01", exact: true })).toBeVisible();
    await expect(page.locator("table").getByText("IT", { exact: true })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Section", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Support", exact: true })).toBeVisible();
  });

  test("creates a new user via modal without leaving the page", async ({ page }) => {
    let payload;
    await page.route("**/api/users/regist", async (route) => {
      payload = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "User registered" }),
      });
    });

    await page.goto("/studio/master/users");
    await page.getByRole("button", { name: "Add" }).click();

    const modal = page.locator("dialog[open]");
    const modalTitle = modal.getByRole("heading", { name: "Add User" });
    await expect(modalTitle).toBeVisible();
    await expect(page).toHaveURL(/\/master\/users$/);

    await modal.locator('input[name="username"]').fill("newuser");
    await modal.locator('select[name="roleuser"]').selectOption("user");
    const departmentSelect = modal.getByRole("combobox", { name: "Department", exact: true });
    await departmentSelect.click();
    await expect(modal.getByRole("option", { name: "ENG", exact: true })).toBeVisible();
    await expect(modal.getByRole("option", { name: "ppc", exact: true })).toBeVisible();
    await expect(modal.getByRole("option", { name: "QC", exact: true })).toBeVisible();
    await modal.getByRole("option", { name: "IT", exact: true }).click();
    await expect(modal.locator('select[name="departement"]')).toHaveValue("IT");
    await modal.getByLabel("Section", { exact: true }).fill("Production");
    await modal.locator('input[name="fullname"]').fill("Operator Baru");
    await modal.locator('input[name="password"]').fill("CustomPassword42!");

    await modal.locator('button[type="submit"]:has-text("Save")').click();

    await expect(modalTitle).not.toBeVisible();
    await expect(page).toHaveURL(/\/master\/users$/);
    const toast = page.locator('[role="alert"][title="Success"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("user berhasil di tambahkan");
    expect(payload.section).toBe("Production");
  });

  test("edits an existing user via modal without leaving the page", async ({ page }) => {
    let payload;
    await page.route("**/api/users/update/*", async (route) => {
      payload = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "User updated" }),
      });
    });

    await page.goto("/studio/master/users");
    await page.getByRole("row", { name: /operator01/ }).getByRole("button", { name: "Edit" }).click();

    const modal = page.locator("dialog[open]");
    const modalTitle = modal.getByRole("heading", { name: "Edit User" });
    await expect(modalTitle).toBeVisible();
    await expect(page).toHaveURL(/\/master\/users$/);
    await expect(modal.locator('input[name="username"]')).toHaveValue("operator01");

    await expect(modal.getByLabel("Section", { exact: true })).toHaveValue("Support");
    await modal.getByLabel("Section", { exact: true }).fill("");
    await modal.locator('input[name="fullname"]').fill("Operator Diubah");
    await modal.locator('button[type="submit"]:has-text("Save")').click();

    await expect(modalTitle).not.toBeVisible();
    await expect(page).toHaveURL(/\/master\/users$/);
    const toast = page.locator('[role="alert"][title="Success"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("User berhasil di update");
    expect(payload.section).toBe("");
  });

  test("deletes user via confirmation dialog", async ({ page }) => {
    await page.route("**/api/users/delete/*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ message: "User deleted" }),
      });
    });

    await page.goto("/studio/master/users");

    const deleteBtn = page.getByRole("button", { name: /Hapus|Delete/i });
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();

    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Are you sure you want to delete this data?")).toBeVisible();

    await dialog.locator('button:has-text("Delete")').click();

    const toast = page.locator('[role="alert"][title="Success"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("User berhasil di hapus");
  });
});
