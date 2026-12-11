import { test, expect } from "@playwright/test";
import { ensureUser, login, user } from "./helpers";

test("validation and sold-out UX (mobile smoke)", async ({ page, request }) => {
  await ensureUser(request);
  await page.goto("/register");
  await page.getByLabel("Name").fill("X");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  // Browser/native validation blocks submission; ensure we stay on register.
  await expect(page).toHaveURL(/\/register/);

  await login(page, user.email, user.password);
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();

  // Sold-out event should render disabled action.
  const soldOut = page.locator("article").filter({ hasText: "Sold Out" });
  if ((await soldOut.count()) > 0) {
    await expect(soldOut.first().getByRole("button", { name: "Sold out" })).toBeDisabled();
  }

  // Mobile smoke: key controls visible.
  await expect(page.getByPlaceholder("Search name, venue, category")).toBeVisible();
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
});
