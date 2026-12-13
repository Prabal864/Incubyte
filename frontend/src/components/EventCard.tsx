import type { EventItem } from "../api/types";
import { getBookability } from "../lib/bookability";
import { categoryStyle, stubDate } from "../lib/category";
import { formatDateTime, formatPrice } from "../lib/format";
import { Button, CategoryBadge } from "./ui";

interface EventCardProps {
  event: EventItem;
  now: Date;
  onBook: (event: EventItem) => void;
}

/** Ticket-stub card: coloured date block, perforated divider, details on the right. */
export function EventCard({ event, now, onBook }: EventCardProps) {
  const bookability = getBookability(event, now);
  const seats = `${event.seatsAvailable} ${event.seatsAvailable === 1 ? "seat" : "seats"} left`;
  const lowStock = bookability.canBook && event.seatsAvailable <= 5;
  const { day, month } = stubDate(event.startsAt);

  return (
    <article className="relative flex rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div
        aria-hidden="true"
        className={`flex w-20 shrink-0 flex-col items-center justify-center rounded-l-2xl px-2 py-4 ${categoryStyle(event.category).block}`}
      >
        <span className="font-display text-3xl font-bold leading-none">{day}</span>
        <span className="mt-1 text-xs font-semibold tracking-widest">{month}</span>
      </div>
      {/* Perforation notches */}
      <span aria-hidden="true" className="absolute left-[4.4rem] -top-2.5 h-5 w-5 rounded-full border-b border-line bg-ground" />
      <span aria-hidden="true" className="absolute -bottom-2.5 left-[4.4rem] h-5 w-5 rounded-full border-t border-line bg-ground" />

      <div className="flex min-w-0 flex-1 flex-col gap-3 border-l-2 border-dashed border-line p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-bold leading-snug text-ink">{event.name}</h3>
          <CategoryBadge category={event.category} />
        </div>
        <div className="space-y-0.5 text-sm text-slate-600">
          <p>{formatDateTime(event.startsAt)}</p>
          <p>{event.venue}</p>
        </div>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-1">
          <div>
            <p className="font-display text-xl font-bold text-ink">{formatPrice(event.ticketPrice)}</p>
            <p className={`text-xs font-semibold ${lowStock ? "text-rose-700" : "text-slate-500"}`}>{seats}</p>
          </div>
          <Button onClick={() => onBook(event)} disabled={!bookability.canBook}>
            {bookability.canBook ? "Book tickets" : bookability.reason}
          </Button>
        </div>
      </div>
    </article>
  );
}
