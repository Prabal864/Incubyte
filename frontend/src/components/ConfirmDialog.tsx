import { useState } from "react";
import { errorMessage } from "../lib/errors";
import { Modal } from "./Modal";
import { Button, ErrorAlert } from "./ui";

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/** Asks before a destructive action, and keeps itself open with the reason if the action fails. */
export function ConfirmDialog({ title, description, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Modal title={title} role="alertdialog" onClose={busy ? () => {} : onCancel}>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      {error ? (
        <div className="mt-4">
          <ErrorAlert>{error}</ErrorAlert>
        </div>
      ) : null}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={confirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
