/** Colour used for a category's date block and badge; full class names so Tailwind can see them. */
const styles: Record<string, { block: string; badge: string }> = {
  concert: { block: "bg-brand-600 text-white", badge: "bg-brand-100 text-brand-700" },
  conference: { block: "bg-teal-700 text-white", badge: "bg-teal-100 text-teal-800" },
  sports: { block: "bg-green-700 text-white", badge: "bg-green-100 text-green-800" },
  theatre: { block: "bg-rose-700 text-white", badge: "bg-rose-100 text-rose-800" },
  comedy: { block: "bg-accent text-ink", badge: "bg-amber-100 text-amber-900" },
  other: { block: "bg-slate-700 text-white", badge: "bg-slate-200 text-slate-700" },
};

export function categoryStyle(category: string) {
  return styles[category] ?? styles.other!;
}

/** Day-of-month and short month for the ticket-stub date block, in the viewer's time zone. */
export function stubDate(iso: string): { day: string; month: string } {
  const date = new Date(iso);
  return {
    day: new Intl.DateTimeFormat("en-IN", { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat("en-IN", { month: "short" }).format(date).toUpperCase(),
  };
}
