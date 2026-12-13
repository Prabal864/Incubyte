import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  title: string;
  /** Use "alertdialog" for confirmations that interrupt the user's flow. */
  role?: "dialog" | "alertdialog";
  onClose: () => void;
  children: ReactNode;
}

/** Accessible modal: labelled, closes on Escape or a backdrop click, and locks page scrolling. */
export function Modal({ title, role = "dialog", onClose, children }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-xl sm:p-8"
      >
        <h2 id={titleId} className="font-display text-xl font-bold text-ink">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}
