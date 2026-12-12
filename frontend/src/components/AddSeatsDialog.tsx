import { useState, type FormEvent } from "react";
import type { EventItem } from "../api/types";
import { errorMessage } from "../lib/errors";
import { validateSeatsToAdd } from "../lib/validation";
import { Modal } from "./Modal";
import { Button, ErrorAlert, TextField } from "./ui";

interface AddSeatsDialogProps {
  event: EventItem;
  onClose: () => void;
  onAdd: (seats: number) => Promise<void>;
}

export function AddSeatsDialog({ event, onClose, onAdd }: AddSeatsDialogProps) {
  const [seats, setSeats] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const problem = validateSeatsToAdd(seats);
    setError(problem);
    if (problem) return;

    setBusy(true);
    try {
      await onAdd(Number(seats));
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <p className="text-sm text-slate-600">
          Currently {event.seatsAvailable} {event.seatsAvailable === 1 ? "seat" : "seats"} available.
        </p>
        <TextField label="Seats to add" type="number" inputMode="numeric" min={1} step={1} autoFocus value={seats} onChange={(e) => setSeats(e.target.value)} />
        {error ? <ErrorAlert>{error}</ErrorAlert> : null}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Adding…" : "Add seats"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
