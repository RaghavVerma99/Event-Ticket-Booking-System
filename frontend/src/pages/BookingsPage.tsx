import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError } from "../api/client";
import type { Booking } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Link } from "react-router";
import { useState } from "react";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function BookingsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [now] = useState(() => Date.now());

  const bookingsQuery = useQuery({
    queryKey: ["bookings"],
    queryFn: () => api<Booking[]>("/api/bookings/me"),
    enabled: !!user,
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) =>
      api<Booking>(`/api/bookings/${bookingId}/cancel`, { method: "POST" }),
    onSuccess: async () => {
      setMessage({ type: "ok", text: "Booking cancelled." });
      await qc.invalidateQueries({ queryKey: ["bookings"] });
      await qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (err) =>
      setMessage({
        type: "err",
        text: err instanceof ApiRequestError ? err.message : "Cancel failed.",
      }),
  });

  if (!user) {
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-white/70 p-8">
        <p className="text-[var(--muted)]">
          Please{" "}
          <Link className="text-[var(--accent)] underline" to="/login">
            log in
          </Link>{" "}
          to see your bookings.
        </p>
      </div>
    );
  }

  const bookings = bookingsQuery.data ?? [];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-3xl font-semibold tracking-tight">My bookings</h2>
        <p className="mt-2 text-[var(--muted)]">
          Track your reservations and cancel before an event starts.
        </p>
      </div>

      {message && (
        <div
          role={message.type === "err" ? "alert" : "status"}
          aria-live={message.type === "err" ? "assertive" : "polite"}
          className={`mb-4 rounded-xl px-4 py-3 text-sm ${message.type === "ok" ? "bg-[#e8f5ec] text-[#1f6a3a]" : "bg-[#fdebea] text-[#9b2c2c]"}`}
        >
          {message.text}
        </div>
      )}
      {bookingsQuery.isLoading && (
        <p className="rounded-2xl border border-[var(--line)] bg-white/70 p-6 text-[var(--muted)]">
          Loading bookings...
        </p>
      )}
      {bookingsQuery.isError && (
        <p role="alert" className="rounded-2xl bg-[#fdebea] p-6 text-[#9b2c2c]">
          {bookingsQuery.error instanceof ApiRequestError
            ? bookingsQuery.error.message
            : "Failed to load bookings."}
        </p>
      )}
      {!bookingsQuery.isLoading && !bookingsQuery.isError && bookings.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white/60 p-10 text-center">
          <p className="text-lg font-medium">No bookings yet.</p>
          <p className="mt-2 text-[var(--muted)]">When you book an event, it will appear here.</p>
          <Link
            className="mt-4 inline-block rounded-xl bg-[var(--ink)] px-5 py-3 text-sm font-medium text-white"
            to="/"
          >
            Browse events
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {bookings.map((b) => {
          const startsAt = b.event?.startsAt ? new Date(b.event.startsAt) : null;
          const canCancel = b.status === "CONFIRMED" && (!startsAt || startsAt.getTime() > now);
          return (
            <article
              key={b.id}
              className="rounded-[1.5rem] border border-[var(--line)] bg-white/85 p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold tracking-tight">
                      {b.event?.name ?? "Event"}
                    </h3>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${b.status === "CONFIRMED" ? "bg-[#e8f5ec] text-[#1f6a3a]" : "bg-[#f3f4f6] text-[var(--muted)]"}`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {b.event?.venue}
                    {b.event?.startsAt ? ` · ${formatDate(b.event.startsAt)}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold">₹{b.totalPrice}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {b.tickets} ticket(s) × ₹{b.unitPrice}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4 text-sm text-[var(--muted)]">
                <p>
                  Booked {formatDate(b.bookedAt)}
                  {b.cancelledAt ? ` · Cancelled ${formatDate(b.cancelledAt)}` : ""}
                </p>
                {canCancel && (
                  <button
                    className="rounded-xl border border-[#e7caca] px-4 py-2 font-medium text-[#9b2c2c] disabled:cursor-not-allowed disabled:opacity-55"
                    disabled={cancelMutation.isPending}
                    onClick={() => {
                      setMessage(null);
                      cancelMutation.mutate(b.id);
                    }}
                  >
                    {cancelMutation.isPending ? "Cancelling..." : "Cancel booking"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
