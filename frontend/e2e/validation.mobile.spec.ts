import { test, expect } from "@playwright/test";
import { ensureUser, login, user } from "./helpers";

test("validation and server-error UX (mobile smoke)", async ({ page, request }) => {
  await ensureUser(request);

  // Native form validation blocks bad registration payload.
  await page.goto("/register");
  await page.getByLabel("Name").fill("X");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/register/);

  // Server error is surfaced in UI.
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("WrongPassword123!");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Invalid email or password.")).toBeVisible();

  // Successful login + mobile smoke controls visible.
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  await expect(page.getByPlaceholder("Search name, venue, category")).toBeVisible();
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
});
