import { render, screen, waitFor } from "@testing-library/react";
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

const admin = {
  id: "a1",
  name: "Admin",
  email: "admin@example.com",
  role: "ADMIN",
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("AdminPage", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("creates, edits, adds seats, and deletes an event", async () => {
    const events: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        if (url.includes("/api/auth/me"))
          return new Response(JSON.stringify(admin), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        if (url.includes("/api/events/search") && method === "GET") {
          return new Response(JSON.stringify(events), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.endsWith("/api/events") && method === "POST") {
          const created = {
            id: "e1",
            ...body,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          };
          events.splice(0, events.length, created);
          return new Response(JSON.stringify(created), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/api/events/e1") && method === "PUT") {
          Object.assign(events[0], body);
          return new Response(JSON.stringify(events[0]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/api/events/e1/add-seats") && method === "POST") {
          events[0].seatsAvailable += body.seats;
          return new Response(JSON.stringify(events[0]), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("/api/events/e1") && method === "DELETE") {
          events.splice(0, events.length);
          return new Response(null, { status: 204 });
        }
        return new Response("not found", { status: 404 });
      }),
    );

    const user = userEvent.setup();
    renderAt("/admin");

    expect(await screen.findByRole("heading", { name: "Admin" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Code"), "EVT-1");
    await user.type(screen.getByLabelText("Name"), "Conf");
    await user.type(screen.getByLabelText("Venue"), "Hall");
    await user.type(screen.getByLabelText("Category"), "tech");
    await user.type(screen.getByLabelText("Starts at"), "2027-01-01T10:00");
    const price = screen.getByLabelText("Price (₹)");
    await user.clear(price);
    await user.type(price, "500");
    const seats = screen.getByLabelText(/^Seats$/);
    await user.clear(seats);
    await user.type(seats, "10");
    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(await screen.findByText("Conf")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Conf 2");
    await user.click(screen.getByRole("button", { name: "Update event" }));
    expect(await screen.findByText("Conf 2")).toBeInTheDocument();

    const addSeatsInput = screen.getByPlaceholderText("+ seats");
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, "5");
    await user.click(screen.getByRole("button", { name: "Add seats" }));
    await waitFor(() => expect(screen.getByText(/15 seats/)).toBeInTheDocument());

    vi.spyOn(window, "confirm").mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("Conf 2")).not.toBeInTheDocument());
  });
});
