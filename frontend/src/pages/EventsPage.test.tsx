import { render, screen, within } from "@testing-library/react";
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
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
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
const events = [
  {
    id: "e1",
    code: "EVT-1",
    name: "React Conf",
    venue: "Hall A",
    category: "tech",
    startsAt: "2027-01-01T10:00:00.000Z",
    price: 500,
    seatsAvailable: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "e2",
    code: "EVT-2",
    name: "Sold Out Show",
    venue: "Hall B",
    category: "music",
    startsAt: "2027-01-02T10:00:00.000Z",
    price: 300,
    seatsAvailable: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("EventsPage", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("searches and books an event via dialog", async () => {
    let booked = false;
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        calls.push(`${method} ${url}`);
        if (url.includes("/api/auth/me"))
          return new Response(JSON.stringify(me), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        if (url.includes("/api/events/search")) {
          const found = !url.includes("q=NoMatch");
          const payload = found
            ? booked
              ? [{ ...events[0], seatsAvailable: 3 }, events[1]]
              : events
            : [];
          return new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/api/events/e1/book") && method === "POST") {
          booked = true;
          return new Response(
            JSON.stringify({
              id: "b1",
              tickets: 2,
              totalPrice: 1000,
              unitPrice: 500,
              status: "CONFIRMED",
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/");

    expect(await screen.findByText("React Conf")).toBeInTheDocument();
    expect(screen.getByText("Sold Out Show")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();

    const search = screen.getByPlaceholderText("Search name, venue, category");
    await user.clear(search);
    await user.type(search, "NoMatch");
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("No upcoming events found.")).toBeInTheDocument();

    await user.clear(search);
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("React Conf")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Book tickets" }));
    const dialog = await screen.findByRole("dialog", { name: "React Conf" });
    const qty = within(dialog).getByLabelText("Tickets for React Conf");
    expect(qty).toHaveValue(1);
    expect(within(dialog).getAllByText("₹500").length).toBeGreaterThanOrEqual(1);
    await user.clear(qty);
    await user.type(qty, "2");
    expect(within(dialog).getByText("₹1000")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Confirm booking" }));
    expect(await screen.findByText(/Booked 2 ticket/)).toBeInTheDocument();
    expect(calls.some((c) => c.startsWith("POST") && c.includes("/api/events/e1/book"))).toBe(true);
  });

  it("shows pagination controls when the API reports total > page size", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calls.push(url);
        if (url.includes("/api/auth/me"))
          return new Response(JSON.stringify(me), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        if (url.includes("/api/events/search")) {
          return new Response(JSON.stringify([events[0]]), {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "X-Total-Count": "2",
              "X-Page": "1",
              "X-Limit": "1",
            },
          });
        }
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/");

    expect(await screen.findByText("React Conf")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("React Conf")).toBeInTheDocument();
    expect(calls.some((c) => c.includes("page=2"))).toBe(true);
  });

  it("disables booking for started events and shows inline dialog errors", async () => {
    const pastEvent = {
      ...events[0],
      id: "e3",
      name: "Past Conf",
      startsAt: "2020-01-01T10:00:00.000Z",
    };
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        calls.push(`${method} ${url}`);
        if (url.includes("/api/auth/me"))
          return new Response(JSON.stringify(me), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        if (url.includes("/api/events/search"))
          return new Response(JSON.stringify([events[0], pastEvent]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        if (url.includes("/api/events/e1/book") && method === "POST") {
          return new Response(
            JSON.stringify({
              error: {
                code: "TICKETS_EXCEED_AVAILABILITY",
                message: "Not enough seats available.",
              },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/");

    expect(await screen.findByText("Past Conf")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Event started" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Book tickets" }));
    const dialog = await screen.findByRole("dialog", { name: "React Conf" });
    await user.click(within(dialog).getByRole("button", { name: "Confirm booking" }));
    expect(await within(dialog).findByText("Not enough seats available.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Confirm booking" })).toBeEnabled();
    expect(calls.filter((c) => c.includes("/api/events/e1/book")).length).toBe(1);
  });
});
