import { useCallback, useEffect, useState } from "react";
import { eventsApi, type EventUpdate } from "../api/endpoints";
import type { EventInput, EventItem } from "../api/types";
import { AddSeatsDialog } from "../components/AddSeatsDialog";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EventFormDialog } from "../components/EventFormDialog";
import { Button, CategoryBadge, EmptyState, ErrorAlert, Loading, PageHeader, SuccessNotice } from "../components/ui";
import { errorMessage } from "../lib/errors";
import { formatDateTime, formatPrice } from "../lib/format";

function Stats({ events }: { events: EventItem[] }) {
  const seats = events.reduce((total, event) => total + event.seatsAvailable, 0);
  const soldOut = events.filter((event) => event.seatsAvailable === 0).length;
  const items = [
    { label: "Events listed", value: events.length },
    { label: "Seats available", value: seats.toLocaleString("en-IN") },
    { label: "Fully booked", value: soldOut },
  ];
  return (
    <dl className="grid grid-cols-3 gap-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{item.label}</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; event: EventItem }
  | { kind: "delete"; event: EventItem }
  | { kind: "seats"; event: EventItem }
  | null;

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setEvents(await eventsApi.list());
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Closes the dialog, shows the confirmation and refreshes the table. */
  async function finish(message: string) {
    setDialog(null);
    setNotice(message);
    await load();
  }

  async function create(input: EventInput) {
    await eventsApi.create(input);
    await finish("Event created");
  }

  async function update(id: number, changes: EventUpdate) {
    await eventsApi.update(id, changes);
    await finish("Event updated");
  }

  async function remove(event: EventItem) {
    await eventsApi.remove(event.id);
    await finish("Event deleted");
  }

  async function addSeats(event: EventItem, seats: number) {
    await eventsApi.addSeats(event.id, seats);
    await finish(`Added ${seats.toLocaleString("en-US")} ${seats === 1 ? "seat" : "seats"} to ${event.name}`);
  }

  return (
    <>
      <PageHeader
        title="Manage events"
        subtitle="Create events, adjust details and capacity, or remove events with no bookings."
        action={<Button onClick={() => setDialog({ kind: "create" })}>New event</Button>}
      />
      <div className="space-y-4">
        {events !== null && events.length > 0 ? <Stats events={events} /> : null}
        {notice ? <SuccessNotice onDismiss={() => setNotice(null)}>{notice}</SuccessNotice> : null}
        {error ? (
          <div className="space-y-3">
            <ErrorAlert>{error}</ErrorAlert>
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        ) : null}
        {events === null && !error ? <Loading label="Loading events…" /> : null}
        {events !== null && events.length === 0 ? <EmptyState title="No upcoming events yet." /> : null}

        {events !== null && events.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-sm">
            <table className="min-w-full divide-y divide-line text-left text-sm">
              <thead className="bg-brand-50 text-xs font-semibold uppercase tracking-wide text-brand-700">
                <tr>
                  <th scope="col" className="px-4 py-3">Code</th>
                  <th scope="col" className="px-4 py-3">Event</th>
                  <th scope="col" className="px-4 py-3">Starts</th>
                  <th scope="col" className="px-4 py-3">Price</th>
                  <th scope="col" className="px-4 py-3">Seats</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-ground">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">{event.code}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{event.name}</p>
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        {event.venue} <CategoryBadge category={event.category} />
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(event.startsAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatPrice(event.ticketPrice)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{event.seatsAvailable}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDialog({ kind: "seats", event })} aria-label={`Add seats to ${event.name}`}>
                          + Seats
                        </Button>
                        <Button variant="secondary" onClick={() => setDialog({ kind: "edit", event })} aria-label={`Edit ${event.name}`}>
                          Edit
                        </Button>
                        <Button variant="ghost" className="text-rose-700! hover:bg-rose-50" onClick={() => setDialog({ kind: "delete", event })} aria-label={`Delete ${event.name}`}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      {dialog?.kind === "create" ? (
        <EventFormDialog onClose={() => setDialog(null)} onCreate={create} onUpdate={update} />
      ) : null}
      {dialog?.kind === "edit" ? (
        <EventFormDialog event={dialog.event} onClose={() => setDialog(null)} onCreate={create} onUpdate={update} />
      ) : null}
      {dialog?.kind === "seats" ? (
        <AddSeatsDialog event={dialog.event} onClose={() => setDialog(null)} onAdd={(seats) => addSeats(dialog.event, seats)} />
      ) : null}
      {dialog?.kind === "delete" ? (
        <ConfirmDialog
          title={`Delete ${dialog.event.name}?`}
          description="This cannot be undone. Events that already have bookings cannot be deleted."
          confirmLabel="Yes, delete event"
          cancelLabel="Keep event"
          onConfirm={() => remove(dialog.event)}
          onCancel={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
