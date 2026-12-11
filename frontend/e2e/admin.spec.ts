import { test, expect } from "@playwright/test";
import { admin, login, ensureUser, user } from "./helpers";

test("admin manages events and attendee is blocked", async ({ page, request }) => {
  await ensureUser(request);

  // Attendee cannot access admin (route guard redirects to events).
  await login(page, user.email, user.password);
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();

  // Admin manages events.
  await page.getByRole("button", { name: "Log out" }).click();
  await login(page, admin.email, admin.password);
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page.getByRole("heading", { name: "Admin" })).toBeVisible();

  const code = `E2E-${Date.now()}`;
  await page.getByLabel("Code").fill(code);
  await page.getByLabel("Name").fill("E2E Event");
  await page.getByLabel("Venue").fill("E2E Hall");
  await page.getByLabel("Category").fill("test");
  await page.getByLabel("Starts at").fill("2027-06-01T10:00");
  await page.getByLabel("Price (₹)").fill("100");
  await page.getByLabel(/^Seats$/).fill("10");
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.locator("p").filter({ hasText: "E2E Event (" })).toBeVisible();

  // Edit that event only.
  const row = page
    .locator("div.flex.flex-wrap.items-center.justify-between.gap-4")
    .filter({ hasText: "E2E Event (" })
    .first();
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("E2E Event Updated");
  await page.getByRole("button", { name: "Update event" }).click();
  await expect(page.locator("p").filter({ hasText: "E2E Event Updated" })).toBeVisible();

  // Add seats on that event only.
  const updatedRow = page
    .locator("div.flex.flex-wrap.items-center.justify-between.gap-4")
    .filter({ hasText: "E2E Event Updated" })
    .first();
  await updatedRow.getByPlaceholder("+ seats").fill("5");
  await updatedRow.getByRole("button", { name: "Add seats" }).click();
  await expect(page.getByText("15 seats")).toBeVisible();

  // Delete that event only.
  page.once("dialog", (d) => d.accept());
  const deletableRow = page
    .locator("div.flex.flex-wrap.items-center.justify-between.gap-4")
    .filter({ hasText: "E2E Event Updated" })
    .first();
  await deletableRow.getByRole("button", { name: "Delete" }).click();
  await expect(page.locator("p").filter({ hasText: "E2E Event Updated" })).toHaveCount(0);
});
