import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { admin, login, ensureUser, user } from "./helpers";

test.describe("accessibility smoke", () => {
  test("public pages have no serious axe violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
    const home = await new AxeBuilder({ page }).analyze();
    expect(home.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual(
      [],
    );

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    const loginPage = await new AxeBuilder({ page }).analyze();
    expect(
      loginPage.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")),
    ).toEqual([]);

    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
    const register = await new AxeBuilder({ page }).analyze();
    expect(
      register.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")),
    ).toEqual([]);
  });

  test("authenticated and admin pages have no serious axe violations", async ({
    page,
    request,
  }) => {
    await ensureUser(request);
    await login(page, user.email, user.password);
    await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
    await page.goto("/bookings");
    await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
    const bookings = await new AxeBuilder({ page }).analyze();
    expect(
      bookings.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")),
    ).toEqual([]);

    await page.getByRole("button", { name: "Log out" }).click();
    await login(page, admin.email, admin.password);
    await page.getByRole("link", { name: "Admin" }).click();
    await expect(page.getByRole("heading", { name: "Admin" })).toBeVisible();
    const adminPage = await new AxeBuilder({ page }).analyze();
    expect(
      adminPage.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")),
    ).toEqual([]);
  });
});
