import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl py-4 sm:py-10">
      <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm md:grid md:grid-cols-2">
        <aside aria-hidden="true" className="hidden flex-col justify-between gap-10 bg-ink p-10 text-white md:flex">
          <div className="relative flex -rotate-3 overflow-hidden rounded-2xl bg-brand-600">
            <div className="flex-1 p-5">
              <p className="text-xs font-semibold tracking-widest text-brand-100">ADMIT TWO · CONCERT</p>
              <p className="mt-2 font-display text-2xl font-bold leading-tight">Rock Night Live</p>
              <p className="mt-1 text-sm text-brand-100">Delhi Arena · Sat, 7:30 PM</p>
            </div>
            <div className="flex flex-col items-center justify-center border-l-2 border-dashed border-white/50 bg-accent px-5 text-ink">
              <span className="font-display text-3xl font-bold leading-none">10</span>
              <span className="mt-1 text-xs font-semibold tracking-widest">JAN</span>
            </div>
          </div>
          <div>
            <p className="font-display text-3xl font-bold leading-tight">Your seat is one tap away.</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Book tickets, manage your bookings and cancel any time before the event starts.
            </p>
          </div>
        </aside>
        <div className="p-6 sm:p-10">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mb-6 mt-1.5 text-sm text-slate-600">{subtitle}</p>
          {children}
          <p className="mt-6 text-center text-sm text-slate-600">{footer}</p>
        </div>
      </div>
    </div>
  );
}
