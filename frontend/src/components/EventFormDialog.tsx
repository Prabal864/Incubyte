import { useState, type FormEvent } from "react";
import type { EventUpdate } from "../api/endpoints";
import { EVENT_CATEGORIES, type EventCategory, type EventInput, type EventItem } from "../api/types";
import { errorMessage } from "../lib/errors";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "../lib/format";
import { validateEventInput, type EventFormErrors } from "../lib/validation";
import { Modal } from "./Modal";
import { Button, ErrorAlert, SelectField, TextField } from "./ui";

interface EventFormDialogProps {
  /** Present when editing; absent when creating. */
  event?: EventItem;
  onClose: () => void;
  onCreate: (input: EventInput) => Promise<void>;
  onUpdate: (id: number, changes: EventUpdate) => Promise<void>;
}

export function EventFormDialog({ event, onClose, onCreate, onUpdate }: EventFormDialogProps) {
  const editing = event !== undefined;
  const [code, setCode] = useState(event?.code ?? "");
  const [name, setName] = useState(event?.name ?? "");
  const [venue, setVenue] = useState(event?.venue ?? "");
  const [category, setCategory] = useState<EventCategory>(event?.category ?? "concert");
  const [startsAtLocal, setStartsAtLocal] = useState(event ? toDateTimeLocalValue(event.startsAt) : "");
  const [ticketPrice, setTicketPrice] = useState(event ? String(event.ticketPrice) : "");
  const [seats, setSeats] = useState("");
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const input: EventInput = {
      code: code.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      startsAt: fromDateTimeLocalValue(startsAtLocal),
      ticketPrice: ticketPrice.trim(),
      seatsAvailable: editing ? event.seatsAvailable : seats.trim() === "" ? Number.NaN : Number(seats),
    };

    // Editing keeps the original start time valid even if the event has already begun.
    const problems = validateEventInput(input, new Date(), { requireFutureStart: !editing });
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length > 0) return;

    setBusy(true);
    try {
      if (editing) {
        await onUpdate(event.id, changedFields(event, input, startsAtLocal));
      } else {
        await onCreate(input);
      }
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? "Edit event" : "New event"} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Code" value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} />
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        </div>
        <TextField label="Venue" value={venue} onChange={(e) => setVenue(e.target.value)} error={errors.venue} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
            {EVENT_CATEGORIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </SelectField>
          <TextField label="Starts at" type="datetime-local" value={startsAtLocal} onChange={(e) => setStartsAtLocal(e.target.value)} error={errors.startsAt} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Ticket price" type="number" inputMode="decimal" min={0} step="0.01" value={ticketPrice} onChange={(e) => setTicketPrice(e.target.value)} error={errors.ticketPrice} />
          {editing ? null : (
            <TextField label="Seats" type="number" inputMode="numeric" min={0} step={1} value={seats} onChange={(e) => setSeats(e.target.value)} error={errors.seatsAvailable} />
          )}
        </div>
        {failure ? <ErrorAlert>{failure}</ErrorAlert> : null}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Create event"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Only fields the admin actually changed are sent, so a stale form cannot overwrite concurrent edits. */
function changedFields(original: EventItem, input: EventInput, startsAtLocal: string): EventUpdate {
  const changes: EventUpdate = {};
  if (input.code !== original.code) changes.code = input.code;
  if (input.name !== original.name) changes.name = input.name;
  if (input.venue !== original.venue) changes.venue = input.venue;
  if (input.category !== original.category) changes.category = input.category;
  if (startsAtLocal !== toDateTimeLocalValue(original.startsAt)) changes.startsAt = input.startsAt;
  if (Number(input.ticketPrice) !== original.ticketPrice) changes.ticketPrice = input.ticketPrice;
  return changes;
}
