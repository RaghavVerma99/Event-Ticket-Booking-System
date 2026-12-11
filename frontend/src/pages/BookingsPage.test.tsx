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

const me = {
  id: "u1",
  name: "Asha",
  email: "asha@example.com",
  role: "USER",
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("BookingsPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("lists bookings and cancels one", async () => {
    let cancelled = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.includes("/api/auth/me")) {
          return new Response(JSON.stringify(me), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/api/bookings") && !url.includes("/cancel") && method === "GET") {
          return new Response(
            JSON.stringify([
              {
                id: "b1",
                userId: "u1",
                eventId: "e1",
                tickets: 2,
                unitPrice: 100,
                totalPrice: 200,
                status: cancelled ? "CANCELLED" : "CONFIRMED",
                bookedAt: "2026-12-01T10:00:00.000Z",
                cancelledAt: cancelled ? "2026-12-01T11:00:00.000Z" : null,
                event: {
                  id: "e1",
                  code: "EVT-1",
                  name: "Conf",
                  venue: "Hall",
                  category: "tech",
                  startsAt: "2027-01-01T10:00:00.000Z",
                  price: 100,
                },
              },
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/bookings/b1/cancel") && method === "POST") {
          cancelled = true;
          return new Response(
            JSON.stringify({
              id: "b1",
              status: "CANCELLED",
              cancelledAt: "2026-12-01T11:00:00.000Z",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/bookings");

    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeInTheDocument();
    expect(await screen.findByText("Conf")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    expect(await screen.findByText("CANCELLED")).toBeInTheDocument();
  });
});
