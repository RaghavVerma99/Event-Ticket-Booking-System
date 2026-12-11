import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { App } from "../App";
import { AuthProvider } from "../auth/AuthContext";

function renderAt(path: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("RegisterPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("registers and redirects to events", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push(`${init?.method ?? "GET"} ${url}`);
        if (url.includes("/api/auth/me")) {
          return new Response(
            JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "no" } }),
            {
              status: 401,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (url.includes("/api/auth/register")) {
          return new Response(
            JSON.stringify({
              user: {
                id: "u1",
                name: "Asha",
                email: "asha@example.com",
                role: "USER",
                createdAt: new Date().toISOString(),
              },
              token: "t",
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/events/search")) {
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/register");

    await screen.findByRole("heading", { name: "Create account" });
    await user.type(screen.getByLabelText("Name"), "Asha");
    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText(/^Password/), "Password123!");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Upcoming events")).toBeInTheDocument();
    expect(calls.some((c) => c.includes("POST") && c.includes("/api/auth/register"))).toBe(true);
  });
});
