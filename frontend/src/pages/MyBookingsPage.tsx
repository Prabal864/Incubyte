import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { bookingsApi } from "../api/endpoints";
import type { Booking } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Button, CategoryBadge, EmptyState, ErrorAlert, Loading, PageHeader, SuccessNotice } from "../components/ui";
import { errorMessage } from "../lib/errors";
import { categoryStyle, stubDate } from "../lib/category";
import { formatDateTime, formatPrice } from "../lib/format";

function StatusBadge({ status }: { status: Booking["status"] }) {
  const styles = status === "confirmed" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600";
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
            <Link to="/" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
              Browse events
            </Link>
          </EmptyState>
        ) : null}

        <ul className="space-y-4">
          {bookings?.map((booking) => {
            const { day, month } = stubDate(booking.event.startsAt);
            const cancelled = booking.status === "cancelled";
            return (
              <li
                key={booking.id}
                className={`flex rounded-2xl border border-line bg-white shadow-sm ${cancelled ? "opacity-75" : ""}`}
              >
                <div
                  aria-hidden="true"
                  className={`flex w-20 shrink-0 flex-col items-center justify-center rounded-l-2xl px-2 py-4 ${cancelled ? "bg-slate-300 text-slate-700" : categoryStyle(booking.event.category).block}`}
                >
                  <span className="font-display text-3xl font-bold leading-none">{day}</span>
                  <span className="mt-1 text-xs font-semibold tracking-widest">{month}</span>
                </div>
                <div className="min-w-0 flex-1 border-l-2 border-dashed border-line p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-ink">{booking.event.name}</h2>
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
                      <p className="font-display text-xl font-bold text-ink">{formatPrice(booking.totalPrice)}</p>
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
                </div>
              </li>
            );
          })}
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
