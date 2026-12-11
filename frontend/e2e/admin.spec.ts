import { test, expect } from "@playwright/test";
import { admin, login, ensureUser, user } from "./helpers";

test("admin manages events and attendee is blocked", async ({ page, request }) => {
  await ensureUser(request);

  // Attendee cannot access admin.
  await login(page, user.email, user.password);
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();

  // Admin creates/edits/adds seats/deletes.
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
  await expect(page.getByText("E2E Event")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).first().click();
  await page.getByLabel("Name").fill("E2E Event Updated");
  await page.getByRole("button", { name: "Update event" }).click();
  await expect(page.getByText("E2E Event Updated")).toBeVisible();

  await page.getByPlaceholder("+ seats").first().fill("5");
  await page.getByRole("button", { name: "Add seats" }).first().click();
  await expect(page.getByText(/15 seats/)).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete" }).first().click();
  await expect(page.getByText("E2E Event Updated")).toHaveCount(0);
});
