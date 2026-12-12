const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function formatPrice(amount: number): string {
  return amount === 0 ? "Free" : currency.format(amount);
}

/** Formats an ISO instant for display; pass a time zone to make the output deterministic. */
export function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone }).format(
    new Date(iso),
  );
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Converts an ISO instant to the local "yyyy-MM-ddTHH:mm" value used by <input type="datetime-local">. */
export function toDateTimeLocalValue(iso: string): string {
  const date = new Date(iso);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Interprets a datetime-local value in the browser's time zone and returns an ISO instant (UTC). */
export function fromDateTimeLocalValue(local: string): string {
  if (!local) return "";
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
