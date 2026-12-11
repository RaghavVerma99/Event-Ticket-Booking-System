import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { App } from "./App";
import { AuthProvider } from "./auth/AuthContext";

function renderApp(initial = "/") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={[initial]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("App", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders events page and empty state", async () => {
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

    renderApp("/");
    expect(await screen.findByText("Upcoming events")).toBeInTheDocument();
    expect(await screen.findByText("No upcoming events found.")).toBeInTheDocument();
  });

  it("renders login page", async () => {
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

    renderApp("/login");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });
});
