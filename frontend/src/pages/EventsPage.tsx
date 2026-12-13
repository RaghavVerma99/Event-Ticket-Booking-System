import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, apiPage, ApiRequestError } from "../api/client";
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

function parseFilters(params: URLSearchParams): Filters {
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    minPrice: params.get("minPrice") ?? "",
    maxPrice: params.get("maxPrice") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
  };
}

export function EventsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const [draft, setDraft] = useState<Filters>(filters);
  const filtersKey = searchParams.toString();
  const [prevFiltersKey, setPrevFiltersKey] = useState(filtersKey);
  if (filtersKey !== prevFiltersKey) {
    setPrevFiltersKey(filtersKey);
    setDraft(filters);
  }
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selected, setSelected] = useState<Event | null>(null);
  const [qty, setQty] = useState(1);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!selected) return;
    const previous = triggerRef.current;
    const first =
      dialogRef.current?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
    first?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setSelected(null);
        setDialogError(null);
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && active === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [selected]);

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
      return apiPage<Event>(`/api/events/search?${params.toString()}`);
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
      setDialogError(null);
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ["events"] });
      await qc.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: (err) => {
      const text = err instanceof ApiRequestError ? err.message : "Booking failed.";
      setDialogError(text);
      setMessage({ type: "err", text });
    },
  });

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const next = new URLSearchParams();
    if (draft.q) next.set("q", draft.q);
    if (draft.category) next.set("category", draft.category);
    if (draft.minPrice) next.set("minPrice", draft.minPrice);
    if (draft.maxPrice) next.set("maxPrice", draft.maxPrice);
    if (draft.from) next.set("from", draft.from);
    if (draft.to) next.set("to", draft.to);
    next.set("page", "1");
    setSearchParams(next);
  }

  function clear() {
    setDraft(empty);
    setMessage(null);
    setSearchParams(new URLSearchParams());
  }

  function setPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
  }

  function openBooking(event: Event, trigger: HTMLButtonElement) {
    triggerRef.current = trigger;
    setSelected(event);
    setQty(1);
    setDialogError(null);
    setMessage(null);
  }

  function closeBooking() {
    setSelected(null);
    setDialogError(null);
  }

  const pageResult = eventsQuery.data;
  const events = pageResult?.items ?? [];
  const total = pageResult?.total ?? events.length;
  const pageSize = pageResult?.limit ?? 20;
  const hasPrev = page > 1;
  const hasNext = page * pageSize < total;
  const selectedStarted = selected ? new Date(selected.startsAt).getTime() <= now : false;
  const selectedSoldOut = selected ? selected.seatsAvailable <= 0 : false;
  const qtyInvalid =
    !selected ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > selected.seatsAvailable ||
    selectedSoldOut ||
    selectedStarted;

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
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--muted)]">
            Browse upcoming events, search by what matters, and book tickets with confidence.
          </p>
        </div>
        <div className="rounded-[2rem] border border-[var(--line)] bg-white/80 p-6 shadow-[0_20px_80px_rgba(24,33,43,0.08)]">
          <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--muted-2)]">
            Search events
          </h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={onSearch}>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block text-[var(--muted-2)]">Search</span>
              <input
                aria-label="Search name, venue, or category"
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                placeholder="Search name, venue, category"
                value={draft.q}
                onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted-2)]">Category</span>
              <input
                aria-label="Category"
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                placeholder="Category"
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted-2)]">Min price</span>
                <input
                  aria-label="Minimum price"
                  className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                  placeholder="Min ₹"
                  type="number"
                  min="0"
                  value={draft.minPrice}
                  onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted-2)]">Max price</span>
                <input
                  aria-label="Maximum price"
                  className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                  placeholder="Max ₹"
                  type="number"
                  min="0"
                  value={draft.maxPrice}
                  onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })}
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted-2)]">From</span>
              <input
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                type="datetime-local"
                value={draft.from}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted-2)]">To</span>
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
          role={message.type === "err" ? "alert" : "status"}
          aria-live={message.type === "err" ? "assertive" : "polite"}
          className={`rounded-xl px-4 py-3 text-sm ${message.type === "ok" ? "bg-[#e8f5ec] text-[#1f6a3a]" : "bg-[#fdebea] text-[#9b2c2c]"}`}
        >
          {message.text}
        </div>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="text-2xl font-semibold tracking-tight">Upcoming events</h3>
          <span className="text-sm text-[var(--muted-2)]">{total} event(s)</span>
        </div>

        {eventsQuery.isLoading && (
          <p className="rounded-2xl border border-[var(--line)] bg-white/70 p-6 text-[var(--muted)]">
            Loading events...
          </p>
        )}
        {eventsQuery.isError && (
          <p role="alert" className="rounded-2xl bg-[#fdebea] p-6 text-[#9b2c2c]">
            {eventsQuery.error instanceof ApiRequestError
              ? eventsQuery.error.message
              : "Failed to load events."}
          </p>
        )}
        {!eventsQuery.isLoading && !eventsQuery.isError && events.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white/60 p-10 text-center">
            <p className="text-lg font-medium">No upcoming events found.</p>
            <p className="mt-2 text-[var(--muted)]">Try adjusting filters, or check back later.</p>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => {
            const soldOut = event.seatsAvailable <= 0;
            const started = new Date(event.startsAt).getTime() <= now;
            const unavailableReason = soldOut ? "Sold out" : started ? "Event started" : null;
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
                  <span className="rounded-full bg-[#fbf8f2] px-3 py-1 text-xs font-medium text-[var(--muted)]">
                    {event.code}
                  </span>
                </div>
                <dl className="mt-4 space-y-2 text-sm text-[var(--muted)]">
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
                    <p className="text-sm text-[var(--muted)]">
                      <Link className="text-[var(--accent)] underline" to="/login">
                        Log in
                      </Link>{" "}
                      to book tickets.
                    </p>
                  ) : unavailableReason ? (
                    <button
                      className="w-full rounded-xl bg-[var(--ink)] px-4 py-2 font-medium text-white disabled:cursor-not-allowed disabled:opacity-55"
                      disabled
                    >
                      {unavailableReason}
                    </button>
                  ) : (
                    <button
                      className="w-full rounded-xl bg-[var(--ink)] px-4 py-2 font-medium text-white"
                      onClick={(e) => openBooking(event, e.currentTarget)}
                    >
                      Book tickets
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            className="rounded-xl border border-[var(--line)] px-4 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-55"
            disabled={!hasPrev}
            onClick={() => setPage(Math.max(1, page - 1))}
          >
            Previous
          </button>
          <span className="text-sm text-[var(--muted-2)]">
            Page {page} of {Math.max(1, Math.ceil(total / Math.max(1, pageSize)))}
          </span>
          <button
            className="rounded-xl border border-[var(--line)] px-4 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-55"
            disabled={!hasNext}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(24,33,43,0.45)] p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeBooking();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-dialog-title"
            className="w-full max-w-lg rounded-[2rem] border border-[var(--line)] bg-[#fbf8f2] p-6 shadow-[0_24px_100px_rgba(24,33,43,0.25)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                  Book tickets
                </p>
                <h3
                  id="booking-dialog-title"
                  className="mt-2 text-2xl font-semibold tracking-tight"
                >
                  {selected.name}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {selected.venue} · {formatDate(selected.startsAt)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close booking dialog"
                className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                onClick={closeBooking}
              >
                Close
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-white/80 px-4 py-3 text-sm">
                <span className="text-[var(--muted)]">Price per ticket</span>
                <span className="font-medium">₹{selected.price}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/80 px-4 py-3 text-sm">
                <span className="text-[var(--muted)]">Seats available</span>
                <span className="font-medium">{selected.seatsAvailable}</span>
              </div>

              <label className="block text-sm">
                <span className="mb-1 block font-medium">Number of tickets</span>
                <input
                  aria-label={`Tickets for ${selected.name}`}
                  className="w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3"
                  type="number"
                  min={1}
                  max={Math.max(1, selected.seatsAvailable)}
                  value={qty}
                  disabled={selectedSoldOut || selectedStarted || bookMutation.isPending}
                  onChange={(e) => setQty(Number(e.target.value))}
                />
                <span className="mt-1 block text-xs text-[var(--muted-2)]">
                  Choose between 1 and {selected.seatsAvailable}.
                </span>
              </label>

              <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-white px-4 py-3">
                <span className="text-sm text-[var(--muted)]">Total</span>
                <span className="text-lg font-semibold">
                  ₹{Number.isFinite(qty) && qty > 0 ? selected.price * qty : 0}
                </span>
              </div>

              {dialogError && (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fdebea] px-4 py-3 text-sm text-[#9b2c2c]"
                >
                  {dialogError}
                </p>
              )}
              {selectedStarted && (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fdebea] px-4 py-3 text-sm text-[#9b2c2c]"
                >
                  This event has already started and cannot be booked.
                </p>
              )}
              {selectedSoldOut && (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fdebea] px-4 py-3 text-sm text-[#9b2c2c]"
                >
                  This event is sold out.
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  className="rounded-xl border border-[var(--line)] px-5 py-3 font-medium"
                  onClick={closeBooking}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-xl bg-[var(--ink)] px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-55"
                  disabled={qtyInvalid || bookMutation.isPending}
                  onClick={() => {
                    setDialogError(null);
                    bookMutation.mutate({ eventId: selected.id, tickets: qty });
                  }}
                >
                  {bookMutation.isPending ? "Booking..." : "Confirm booking"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
