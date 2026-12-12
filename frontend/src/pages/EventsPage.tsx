import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { api, ApiRequestError, apiPage } from "../api/client";
import type { Booking, Event } from "../api/types";
import { useAuth } from "../auth/AuthContext";

type Filters = {
  q: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  from: string;
  to: string;
};

const empty: Filters = { q: "", category: "", minPrice: "", maxPrice: "", from: "", to: "" };

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function EventsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Filters>(empty);
  const [filters, setFilters] = useState<Filters>(empty);
  const [page, setPage] = useState(1);
  const [ticketsByEvent, setTicketsByEvent] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const queryKey = useMemo(() => ["events", filters, page], [filters, page]);
  const eventsQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.q) params.set("q", filters.q);
      if (filters.category) params.set("category", filters.category);
      if (filters.minPrice) params.set("minPrice", filters.minPrice);
      if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
      if (filters.from) params.set("from", new Date(filters.from).toISOString());
      if (filters.to) params.set("to", new Date(filters.to).toISOString());
      params.set("page", String(page));
      params.set("limit", "20");
      const qs = params.toString();
      return apiPage<Event>(`/api/events/search${qs ? `?${qs}` : ""}`);
    },
  });

  const bookMutation = useMutation({
    mutationFn: async ({ eventId, tickets }: { eventId: string; tickets: number }) =>
      api<Booking>(`/api/events/${eventId}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets }),
      }),
    onSuccess: async (booking) => {
      setMessage({
        type: "ok",
        text: `Booked ${booking.tickets} ticket(s). Total ₹${booking.totalPrice}.`,
      });
      await qc.invalidateQueries({ queryKey: ["events"] });
      await qc.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: (err) => {
      setMessage({
        type: "err",
        text: err instanceof ApiRequestError ? err.message : "Booking failed.",
      });
    },
  });

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setFilters(draft);
    setPage(1);
  }

  function clear() {
    setDraft(empty);
    setFilters(empty);
    setMessage(null);
    setPage(1);
  }

  const pageResult = eventsQuery.data;
  const events = pageResult?.items ?? [];
  const total = pageResult?.total ?? events.length;
  const pageSize = pageResult?.limit ?? events.length;
  const hasPrev = page > 1;
  const hasNext = page * pageSize < total;

  return (
    <div className="space-y-8">
      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div>
          <p className="inline-flex rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-medium text-[var(--accent-strong)]">
            Live events
          </p>
          <h2 className="mt-5 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight">
            Find the next room worth showing up for.
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[#4f5b66]">
            Browse upcoming events, search by what matters, and book tickets with confidence.
          </p>
        </div>
        <div className="rounded-[2rem] border border-[var(--line)] bg-white/80 p-6 shadow-[0_20px_80px_rgba(24,33,43,0.08)]">
          <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6a747d]">
            Search events
          </h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={onSearch}>
            <input
              className="rounded-xl border border-[var(--line)] px-4 py-3 sm:col-span-2"
              placeholder="Search name, venue, category"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
            />
            <input
              className="rounded-xl border border-[var(--line)] px-4 py-3"
              placeholder="Category"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className="rounded-xl border border-[var(--line)] px-4 py-3"
                placeholder="Min ₹"
                type="number"
                min="0"
                value={draft.minPrice}
                onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })}
              />
              <input
                className="rounded-xl border border-[var(--line)] px-4 py-3"
                placeholder="Max ₹"
                type="number"
                min="0"
                value={draft.maxPrice}
                onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })}
              />
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-[#6a747d]">From</span>
              <input
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                type="datetime-local"
                value={draft.from}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-[#6a747d]">To</span>
              <input
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                type="datetime-local"
                value={draft.to}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
            </label>
            <div className="flex gap-3 sm:col-span-2">
              <button
                className="rounded-xl bg-[var(--ink)] px-5 py-3 font-medium text-white"
                type="submit"
              >
                Search
              </button>
              <button
                className="rounded-xl border border-[var(--line)] px-5 py-3 font-medium"
                type="button"
                onClick={clear}
              >
                Clear
              </button>
            </div>
          </form>
        </div>
      </section>

      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-sm ${message.type === "ok" ? "bg-[#e8f5ec] text-[#1f6a3a]" : "bg-[#fdebea] text-[#9b2c2c]"}`}
        >
          {message.text}
        </div>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="text-2xl font-semibold tracking-tight">Upcoming events</h3>
          <span className="text-sm text-[#6a747d]">{events.length} event(s)</span>
        </div>

        {eventsQuery.isLoading && (
          <p className="rounded-2xl border border-[var(--line)] bg-white/70 p-6 text-[#5a6570]">
            Loading events...
          </p>
        )}
        {eventsQuery.isError && (
          <p className="rounded-2xl bg-[#fdebea] p-6 text-[#9b2c2c]">
            {eventsQuery.error instanceof ApiRequestError
              ? eventsQuery.error.message
              : "Failed to load events."}
          </p>
        )}
        {!eventsQuery.isLoading && !eventsQuery.isError && events.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white/60 p-10 text-center">
            <p className="text-lg font-medium">No upcoming events found.</p>
            <p className="mt-2 text-[#5a6570]">Try adjusting filters, or check back later.</p>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => {
            const tickets = ticketsByEvent[event.id] ?? 1;
            const soldOut = event.seatsAvailable <= 0;
            const invalidTickets =
              !Number.isInteger(tickets) || tickets < 1 || tickets > event.seatsAvailable;
            return (
              <article
                key={event.id}
                className="flex flex-col rounded-[1.5rem] border border-[var(--line)] bg-white/85 p-6 shadow-[0_10px_40px_rgba(24,33,43,0.05)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                      {event.category}
                    </p>
                    <h4 className="mt-2 text-xl font-semibold tracking-tight">{event.name}</h4>
                  </div>
                  <span className="rounded-full bg-[#fbf8f2] px-3 py-1 text-xs font-medium text-[#5a6570]">
                    {event.code}
                  </span>
                </div>
                <dl className="mt-4 space-y-2 text-sm text-[#4f5b66]">
                  <div className="flex justify-between gap-4">
                    <dt>Venue</dt>
                    <dd className="text-right text-[var(--ink)]">{event.venue}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>When</dt>
                    <dd className="text-right text-[var(--ink)]">{formatDate(event.startsAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Price</dt>
                    <dd className="text-right font-medium text-[var(--ink)]">₹{event.price}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Seats left</dt>
                    <dd
                      className={`text-right font-medium ${soldOut ? "text-[#9b2c2c]" : "text-[#1f6a3a]"}`}
                    >
                      {soldOut ? "Sold out" : event.seatsAvailable}
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 flex-1" />
                <div className="mt-5 border-t border-[var(--line)] pt-4">
                  {!user ? (
                    <p className="text-sm text-[#5a6570]">
                      <Link className="text-[var(--accent)] underline" to="/login">
                        Log in
                      </Link>{" "}
                      to book tickets.
                    </p>
                  ) : (
                    <div className="flex items-center gap-3">
                      <input
                        aria-label={`Tickets for ${event.name}`}
                        className="w-20 rounded-xl border border-[var(--line)] px-3 py-2"
                        type="number"
                        min={1}
                        max={Math.max(1, event.seatsAvailable)}
                        value={tickets}
                        disabled={soldOut || bookMutation.isPending}
                        onChange={(e) =>
                          setTicketsByEvent({
                            ...ticketsByEvent,
                            [event.id]: Number(e.target.value),
                          })
                        }
                      />
                      <button
                        className="flex-1 rounded-xl bg-[var(--ink)] px-4 py-2 font-medium text-white disabled:opacity-50"
                        disabled={soldOut || invalidTickets || bookMutation.isPending}
                        onClick={() => {
                          setMessage(null);
                          bookMutation.mutate({ eventId: event.id, tickets });
                        }}
                      >
                        {soldOut ? "Sold out" : bookMutation.isPending ? "Booking..." : "Book"}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            className="rounded-xl border border-[var(--line)] px-4 py-2 font-medium disabled:opacity-40"
            disabled={!hasPrev}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span className="text-sm text-[#6b7580]">
            Page {page} of {Math.max(1, Math.ceil(total / Math.max(1, pageSize)))}
          </span>
          <button
            className="rounded-xl border border-[var(--line)] px-4 py-2 font-medium disabled:opacity-40"
            disabled={!hasNext}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
