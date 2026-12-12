import { useCallback, useEffect, useRef, useState } from "react";
import { eventsApi } from "../api/endpoints";
import type { Booking, EventItem, EventSearchParams } from "../api/types";
import { BookDialog } from "../components/BookDialog";
import { EventCard } from "../components/EventCard";
import { SearchFilters } from "../components/SearchFilters";
import { Button, EmptyState, ErrorAlert, Loading, PageHeader, SuccessNotice } from "../components/ui";
import { errorMessage } from "../lib/errors";
import { useNow } from "../lib/useNow";

export function EventsPage() {
  const now = useNow();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [criteria, setCriteria] = useState<EventSearchParams | null>(null);
  const [selected, setSelected] = useState<EventItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Guards against an older, slower response overwriting a newer one.
  const requestId = useRef(0);

  const load = useCallback(async (filters: EventSearchParams | null) => {
    const current = ++requestId.current;
    setError(null);
    try {
      const result = filters ? await eventsApi.search(filters) : await eventsApi.list();
      if (current === requestId.current) setEvents(result);
    } catch (failure) {
      if (current === requestId.current) setError(errorMessage(failure));
    }
  }, []);

  useEffect(() => {
    void load(criteria);
  }, [load, criteria]);

  function handleBooked(booking: Booking) {
    setSelected(null);
    setNotice(`Booked ${booking.tickets} ${booking.tickets === 1 ? "ticket" : "tickets"} for ${booking.event.name}`);
    void load(criteria);
  }

  return (
    <>
      <PageHeader title="Upcoming events" subtitle="Find something worth leaving the house for." />
      <SearchFilters onSearch={setCriteria} onReset={() => setCriteria(null)} />

      <div className="space-y-4">
        {notice ? <SuccessNotice onDismiss={() => setNotice(null)}>{notice}</SuccessNotice> : null}
        {error ? (
          <div className="space-y-3">
            <ErrorAlert>{error}</ErrorAlert>
            <Button variant="secondary" onClick={() => void load(criteria)}>
              Try again
            </Button>
          </div>
        ) : null}

        {events === null && !error ? <Loading label="Loading events…" /> : null}
        {events !== null && events.length === 0 ? <EmptyState title="No events match your search." /> : null}
        {events !== null && events.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} now={now} onBook={setSelected} />
            ))}
          </div>
        ) : null}
      </div>

      {selected ? <BookDialog event={selected} onClose={() => setSelected(null)} onBooked={handleBooked} /> : null}
    </>
  );
}
