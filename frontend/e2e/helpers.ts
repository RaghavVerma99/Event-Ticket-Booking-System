import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const apiBase = process.env.E2E_API_URL ?? "http://127.0.0.1:3100";
export const admin = { email: "admin@example.com", password: "ChangeMe123!" };
export const user = { name: "E2E User", email: "e2e.user@example.com", password: "Password123!" };

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function ensureUser(request: APIRequestContext) {
  const res = await request.post(`${apiBase}/api/auth/register`, {
    data: user,
  });
  // 201 created or 409 already exists are both fine.
  if (![201, 409].includes(res.status())) {
    expect(res.status(), await res.text()).toBe(201);
  }
}

export async function loginApi(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${apiBase}/api/auth/login`, { data: { email, password } });
  expect(res.ok(), await res.text()).toBeTruthy();
  const body = (await res.json()) as { token: string };
  return body.token;
}
