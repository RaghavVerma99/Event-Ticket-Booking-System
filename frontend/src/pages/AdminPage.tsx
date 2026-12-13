import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError, apiPage } from "../api/client";
import type { Event } from "../api/types";
import { useAuth } from "../auth/AuthContext";

const initial = {
  code: "",
  name: "",
  venue: "",
  category: "",
  startsAt: "",
  price: 0,
  seatsAvailable: 0,
};

function toLocalInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState(initial);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [addSeats, setAddSeats] = useState<Record<string, number>>({});
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());

  const eventsQuery = useQuery({
    queryKey: ["events", "admin", page],
    queryFn: async () =>
      apiPage<Event>(
        `/api/events/search?limit=100&includePast=true&sort=startsAt&order=desc&page=${page}`,
      ),
    enabled: !!user && user.role === "ADMIN",
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        ...form,
        startsAt: new Date(form.startsAt).toISOString(),
        price: Number(form.price),
        seatsAvailable: Number(form.seatsAvailable),
      };
      if (editingId)
        return api<Event>(`/api/events/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      return api<Event>("/api/events", { method: "POST", body: JSON.stringify(body) });
    },
    onSuccess: async () => {
      setMsg({ type: "ok", text: editingId ? "Event updated." : "Event created." });
      setForm(initial);
      setEditingId(null);
      await qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) =>
      setMsg({ type: "err", text: err instanceof ApiRequestError ? err.message : "Save failed." }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api<void>(`/api/events/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setMsg({ type: "ok", text: "Event deleted." });
      await qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) =>
      setMsg({
        type: "err",
        text: err instanceof ApiRequestError ? err.message : "Delete failed.",
      }),
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      api<Event>(`/api/events/${id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats }),
      }),
    onSuccess: async () => {
      setMsg({ type: "ok", text: "Seats added." });
      await qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) =>
      setMsg({
        type: "err",
        text: err instanceof ApiRequestError ? err.message : "Add seats failed.",
      }),
  });

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-white/70 p-8 text-[var(--muted)]">
        Admin access required.
      </div>
    );
  }

  const pageResult = eventsQuery.data;
  const events = pageResult?.items ?? [];
  const total = pageResult?.total ?? events.length;
  const pageSize = pageResult?.limit ?? events.length;
  const hasPrev = page > 1;
  const hasNext = page * pageSize < total;

  function startEdit(e: Event) {
    setEditingId(e.id);
    setForm({
      code: e.code,
      name: e.name,
      venue: e.venue,
      category: e.category,
      startsAt: toLocalInput(e.startsAt),
      price: e.price,
      seatsAvailable: e.seatsAvailable,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight">Admin</h2>
        <p className="mt-2 text-[var(--muted)]">Create, update, and manage events.</p>
      </div>

      {msg && (
        <div
          role={msg.type === "err" ? "alert" : "status"}
          aria-live={msg.type === "err" ? "assertive" : "polite"}
          className={`rounded-xl px-4 py-3 text-sm ${msg.type === "ok" ? "bg-[#e8f5ec] text-[#1f6a3a]" : "bg-[#fdebea] text-[#9b2c2c]"}`}
        >
          {msg.text}
        </div>
      )}

      <section className="rounded-[2rem] border border-[var(--line)] bg-white/80 p-6">
        <h3 className="text-xl font-semibold">{editingId ? "Edit event" : "Create event"}</h3>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            setMsg(null);
            saveMutation.mutate();
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block">Code</span>
            <input
              className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block">Name</span>
            <input
              className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block">Venue</span>
            <input
              className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block">Category</span>
            <input
              className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block">Starts at</span>
            <input
              className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              required
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block">Price (₹)</span>
              <input
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                required
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block">Seats</span>
              <input
                className="w-full rounded-xl border border-[var(--line)] px-4 py-3"
                type="number"
                min={0}
                value={form.seatsAvailable}
                onChange={(e) => setForm({ ...form, seatsAvailable: Number(e.target.value) })}
                required
              />
            </label>
          </div>
          <div className="flex gap-3 sm:col-span-2">
            <button
              className="rounded-xl bg-[var(--ink)] px-5 py-3 font-medium text-white disabled:opacity-60"
              disabled={saveMutation.isPending}
              type="submit"
            >
              {saveMutation.isPending ? "Saving..." : editingId ? "Update event" : "Create event"}
            </button>
            {editingId && (
              <button
                type="button"
                className="rounded-xl border border-[var(--line)] px-5 py-3"
                onClick={() => {
                  setEditingId(null);
                  setForm(initial);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h3 className="mb-4 text-xl font-semibold">Events</h3>
        {eventsQuery.isLoading && <p className="text-[var(--muted)]">Loading...</p>}
        {eventsQuery.isError && (
          <p role="alert" className="rounded-2xl bg-[#fdebea] p-6 text-[#9b2c2c]">
            {eventsQuery.error instanceof ApiRequestError
              ? eventsQuery.error.message
              : "Failed to load events."}
          </p>
        )}
        <div className="space-y-3">
          {events.map((e) => (
            <div
              key={e.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--line)] bg-white/80 p-5"
            >
              <div>
                <p className="font-medium">
                  {e.name} <span className="text-sm text-[var(--muted-2)]">({e.code})</span>
                </p>
                <p className="text-sm text-[var(--muted)]">
                  {e.venue} · {new Date(e.startsAt).toLocaleString()} · ₹{e.price} ·{" "}
                  {e.seatsAvailable} seats
                  {new Date(e.startsAt).getTime() <= now ? (
                    <span className="ml-2 rounded-full bg-[#f3f4f6] px-2 py-0.5 text-xs text-[var(--muted)]">
                      Past
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  aria-label={`Seats to add for ${e.code}`}
                  className="w-24 rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  type="number"
                  min={1}
                  placeholder="+ seats"
                  value={addSeats[e.id] ?? ""}
                  onChange={(ev) => setAddSeats({ ...addSeats, [e.id]: Number(ev.target.value) })}
                />
                <button
                  className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  onClick={() => {
                    const seats = addSeats[e.id];
                    if (Number.isInteger(seats) && seats > 0) {
                      addSeatsMutation.mutate({ id: e.id, seats });
                    }
                  }}
                >
                  Add seats
                </button>
                <button
                  className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  onClick={() => startEdit(e)}
                >
                  Edit
                </button>
                <button
                  className="rounded-xl border border-[#e7caca] px-3 py-2 text-sm text-[#9b2c2c]"
                  onClick={() => {
                    if (confirm(`Delete ${e.name}?`)) deleteMutation.mutate(e.id);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!eventsQuery.isLoading && events.length === 0 && (
            <p className="text-[var(--muted)]">No events yet.</p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            className="rounded-xl border border-[var(--line)] px-4 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-55"
            disabled={!hasPrev}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span className="text-sm text-[var(--muted-2)]">
            Page {page} of {Math.max(1, Math.ceil(total / Math.max(1, pageSize)))}
          </span>
          <button
            className="rounded-xl border border-[var(--line)] px-4 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-55"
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
