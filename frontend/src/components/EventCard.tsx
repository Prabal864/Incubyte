import type { EventItem } from "../api/types";
import { getBookability } from "../lib/bookability";
import { formatDateTime, formatPrice } from "../lib/format";
import { Button, CategoryBadge } from "./ui";

interface EventCardProps {
  event: EventItem;
  now: Date;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, now, onBook }: EventCardProps) {
  const bookability = getBookability(event, now);
  const seats = `${event.seatsAvailable} ${event.seatsAvailable === 1 ? "seat" : "seats"} left`;
  const lowStock = bookability.canBook && event.seatsAvailable <= 5;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="h-1.5 bg-gradient-to-r from-brand-500 via-fuchsia-500 to-amber-400" aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold leading-snug text-slate-900">{event.name}</h3>
          <CategoryBadge category={event.category} />
        </div>
        <div className="space-y-1 text-sm text-slate-600">
          <p>{formatDateTime(event.startsAt)}</p>
          <p>{event.venue}</p>
        </div>
        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <p className="text-xl font-bold text-slate-900">{formatPrice(event.ticketPrice)}</p>
            <p className={`text-xs font-medium ${lowStock ? "text-rose-600" : "text-slate-500"}`}>{seats}</p>
          </div>
          <Button onClick={() => onBook(event)} disabled={!bookability.canBook}>
            {bookability.canBook ? "Book tickets" : bookability.reason}
          </Button>
        </div>
      </div>
    </article>
  );
}
