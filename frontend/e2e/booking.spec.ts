import { test, expect } from "@playwright/test";
import { ensureUser, login, user } from "./helpers";

test("register/browse/book/cancel flow", async ({ page, request }) => {
  await ensureUser(request);
  await login(page, user.email, user.password);
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();

  await page.getByPlaceholder("Search name, venue, category").fill("Music");
  await page.getByRole("button", { name: "Search" }).click();

  const card = page.locator("article").filter({ hasText: "Music Fest" }).first();
  await expect(card).toBeVisible();
  await card.getByRole("spinbutton").fill("1");
  await card.getByRole("button", { name: "Book" }).click();
  await expect(page.getByText(/Booked 1 ticket/)).toBeVisible();

  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByText("Music Fest")).toBeVisible();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText("CANCELLED")).toBeVisible();
});
