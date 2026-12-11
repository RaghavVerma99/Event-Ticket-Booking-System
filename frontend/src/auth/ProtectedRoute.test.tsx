import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { App } from "../App";
import { AuthProvider } from "./AuthContext";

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

describe("Protected routes", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("redirects anonymous user to login for bookings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/auth/me"))
          return new Response(
            JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "no" } }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        if (url.includes("/api/events/search"))
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        return new Response("not found", { status: 404 });
      }),
    );
    renderAt("/bookings");
    expect(
      await screen.findByRole("heading", { name: "Log in" }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("redirects non-admin away from admin", async () => {
    const me = {
      id: "u1",
      name: "Asha",
      email: "asha@example.com",
      role: "USER",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/auth/me"))
          return new Response(JSON.stringify(me), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        if (url.includes("/api/events/search"))
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        return new Response("not found", { status: 404 });
      }),
    );
    renderAt("/admin");
    expect(await screen.findByText("Upcoming events")).toBeInTheDocument();
  });
});
