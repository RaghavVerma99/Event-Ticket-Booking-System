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

describe("LoginPage", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("shows server error on invalid credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.includes("/api/auth/me")) {
          return new Response(
            JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "no" } }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/auth/login") && method === "POST") {
          return new Response(
            JSON.stringify({
              error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/events/search"))
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/login");
    await screen.findByRole("heading", { name: "Log in" });
    await user.type(screen.getByLabelText("Email"), "a@b.com");
    await user.type(screen.getByLabelText("Password"), "wrongpass");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Invalid email or password.")).toBeInTheDocument();
  });
});
