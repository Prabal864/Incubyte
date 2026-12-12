import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { bookingsApi } from "../api/endpoints";
import type { Booking } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Button, CategoryBadge, EmptyState, ErrorAlert, Loading, PageHeader, SuccessNotice } from "../components/ui";
import { errorMessage } from "../lib/errors";
import { formatDateTime, formatPrice } from "../lib/format";

function StatusBadge({ status }: { status: Booking["status"] }) {
  const styles = status === "confirmed" ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {status === "confirmed" ? "Confirmed" : "Cancelled"}
    </span>
  );
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<Booking | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setBookings(await bookingsApi.mine());
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancelPending() {
    if (!pendingCancel) return;
    await bookingsApi.cancel(pendingCancel.id);
    setPendingCancel(null);
    setNotice("Booking cancelled");
    await load();
  }

  return (
    <>
      <PageHeader title="My bookings" subtitle="Everything you've booked, newest first." />
      <div className="space-y-4">
        {notice ? <SuccessNotice onDismiss={() => setNotice(null)}>{notice}</SuccessNotice> : null}
        {error ? (
          <div className="space-y-3">
            <ErrorAlert>{error}</ErrorAlert>
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        ) : null}
        {bookings === null && !error ? <Loading label="Loading bookings…" /> : null}
        {bookings !== null && bookings.length === 0 ? (
          <EmptyState title="You have no bookings yet.">
            <Link to="/" className="font-semibold text-brand-700 hover:underline">
              Browse events
            </Link>
          </EmptyState>
        ) : null}

        <ul className="space-y-4">
          {bookings?.map((booking) => (
            <li
              key={booking.id}
              className={`rounded-2xl border bg-white p-5 shadow-sm ${booking.status === "cancelled" ? "border-slate-200 opacity-75" : "border-slate-200"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{booking.event.name}</h2>
                  <p className="text-sm text-slate-600">
                    {formatDateTime(booking.event.startsAt)} · {booking.event.venue}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <CategoryBadge category={booking.event.category} />
                  <StatusBadge status={booking.status} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                <div className="text-sm text-slate-600">
                  <p>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</p>
                  <p className="text-xl font-bold text-slate-900">{formatPrice(booking.totalPrice)}</p>
                  <p className="text-xs text-slate-500">Booked {formatDateTime(booking.bookedAt)}</p>
                </div>
                {booking.cancellable ? (
                  <Button variant="secondary" onClick={() => setPendingCancel(booking)}>
                    Cancel booking
                  </Button>
                ) : booking.status === "confirmed" ? (
                  <span className="text-sm text-slate-500">Event has started</span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {pendingCancel ? (
        <ConfirmDialog
          title="Cancel this booking?"
          description={`${pendingCancel.tickets} ${pendingCancel.tickets === 1 ? "ticket" : "tickets"} for ${pendingCancel.event.name} will be released.`}
          confirmLabel="Yes, cancel booking"
          cancelLabel="Keep booking"
          onConfirm={cancelPending}
          onCancel={() => setPendingCancel(null)}
        />
      ) : null}
    </>
  );
}
