import { useState, type FormEvent } from "react";
import { bookingsApi } from "../api/endpoints";
import type { Booking, EventItem } from "../api/types";
import { errorMessage } from "../lib/errors";
import { formatPrice } from "../lib/format";
import { validateTicketCount } from "../lib/validation";
import { Modal } from "./Modal";
import { Button, ErrorAlert } from "./ui";

interface BookDialogProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}

export function BookDialog({ event, onClose, onBooked }: BookDialogProps) {
  const [tickets, setTickets] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const count = Number(tickets);
  const step = (delta: number) => {
    const next = Math.min(event.seatsAvailable, Math.max(1, (Number.isInteger(count) ? count : 1) + delta));
    setTickets(String(next));
    setError(null);
  };
  const total = Number.isInteger(count) && count >= 1 ? formatPrice(event.ticketPrice * count) : "—";

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const problem = validateTicketCount(tickets, event.seatsAvailable);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onBooked(await bookingsApi.book(event.id, count));
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Book tickets for ${event.name}`} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <dl className="grid grid-cols-2 gap-2 rounded-xl bg-brand-50 p-3 text-sm">
          <dt className="text-slate-500">Price per ticket</dt>
          <dd className="text-right font-medium">{formatPrice(event.ticketPrice)}</dd>
          <dt className="text-slate-500">Seats left</dt>
          <dd className="text-right font-medium">{event.seatsAvailable}</dd>
        </dl>

        <div>
          <label htmlFor="ticket-count" className="mb-1 block text-sm font-medium text-slate-700">
            Number of tickets
          </label>
          <div className="flex items-center gap-2">
            <Button variant="secondary" className="w-11 shrink-0 px-0 text-lg" aria-label="Fewer tickets" onClick={() => step(-1)} disabled={busy || count <= 1}>
              −
            </Button>
            <input
              id="ticket-count"
              type="number"
              inputMode="numeric"
              min={1}
              max={event.seatsAvailable}
              step={1}
              autoFocus
              value={tickets}
              onChange={(changeEvent) => setTickets(changeEvent.target.value)}
              className="block h-11 w-full min-w-0 appearance-none rounded-xl [&::-webkit-inner-spin-button]:appearance-none [&]:[-moz-appearance:textfield] border border-line px-3 text-center text-base font-semibold outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
            />
            <Button variant="secondary" className="w-11 shrink-0 px-0 text-lg" aria-label="More tickets" onClick={() => step(1)} disabled={busy || count >= event.seatsAvailable}>
              +
            </Button>
          </div>
        </div>

        <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
          <span className="text-sm text-slate-500">Total</span>
          <span data-testid="total" className="font-display text-2xl font-bold text-ink">
            {total}
          </span>
        </div>

        {error ? <ErrorAlert>{error}</ErrorAlert> : null}

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Booking…" : "Confirm booking"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
