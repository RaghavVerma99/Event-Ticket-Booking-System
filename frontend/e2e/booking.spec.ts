import { test, expect } from "@playwright/test";
import { ensureUser, login, user } from "./helpers";

test("register/browse/book/cancel flow", async ({ page, request }) => {
  await ensureUser(request);
  await login(page, user.email, user.password);
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();

  // Seed data has "Indie Nights" (sold out) and "Product Summit 2027" (120 seats).
  await page.getByPlaceholder("Search name, venue, category").fill("Product");
  await page.getByRole("button", { name: "Search" }).click();
  const card = page.locator("article").filter({ hasText: "Product Summit 2027" }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Book tickets" }).click();

  // Booking happens in a dialog with a live total, not via an inline input.
  const dialog = page.getByRole("dialog", { name: "Product Summit 2027" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Tickets for Product Summit 2027").fill("1");
  await expect(dialog.getByText("Total")).toBeVisible();
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText(/Booked 1 ticket/)).toBeVisible();

  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(
    page.locator("article").filter({ hasText: "Product Summit 2027" }).first(),
  ).toBeVisible();
  await page
    .locator("article")
    .filter({ hasText: "Product Summit 2027" })
    .first()
    .getByRole("button", { name: "Cancel booking" })
    .click();
  await expect(page.getByText("Booking cancelled.")).toBeVisible();

  // Sold-out event has a disabled "Sold out" action.
  await page.getByRole("link", { name: "Events" }).click();
  await page.getByPlaceholder("Search name, venue, category").fill("Indie");
  await page.getByRole("button", { name: "Search" }).click();
  const soldOut = page.locator("article").filter({ hasText: "Indie Nights" }).first();
  await expect(soldOut).toBeVisible();
  await expect(soldOut.getByRole("button", { name: "Sold out" })).toBeDisabled();
});
