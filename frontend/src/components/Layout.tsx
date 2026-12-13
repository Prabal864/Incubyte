import type { ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const CalendarIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
);
const TicketIcon = () => (
  <svg {...iconProps}>
    <path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3z" />
    <path d="M14 6v12" strokeDasharray="2 3" />
  </svg>
);
const GearIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
  </svg>
);
const SignOutIcon = () => (
  <svg {...iconProps}>
    <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M16 17l5-5-5-5M21 12H9" />
  </svg>
);

/** Bottom tab on phones, pill in the header from the sm breakpoint up. */
const itemBase =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium transition " +
  "sm:min-h-11 sm:flex-none sm:flex-row sm:gap-2 sm:rounded-xl sm:px-3.5 sm:text-sm";

const linkClasses = ({ isActive }: { isActive: boolean }) =>
  `${itemBase} ${
    isActive
      ? "text-brand-700 sm:bg-white/15 sm:text-white"
      : "text-slate-600 hover:text-brand-700 sm:text-slate-300 sm:hover:bg-white/10 sm:hover:text-white"
  }`;

function Item({ label, icon }: { label: string; icon: ReactNode }) {
  return (
    <>
      {icon}
      <span>{label}</span>
    </>
  );
}

export function Layout() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-ground">
      <header className="sticky top-0 z-40 bg-ink text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
            <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-accent">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3z" />
                <path d="M14 6v12" strokeDasharray="2 3" />
              </svg>
            </span>
            Ticketly
          </Link>
          {user ? (
            <>
              <span className="text-sm font-medium text-slate-300 sm:order-last sm:ml-2">{user.name}</span>
              <nav
                aria-label="Main"
                className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] sm:static sm:ml-auto sm:flex-initial sm:gap-1 sm:border-0 sm:bg-transparent sm:p-0"
              >
                <NavLink to="/" end className={linkClasses}>
                  <Item label="Events" icon={<CalendarIcon />} />
                </NavLink>
                <NavLink to="/bookings" className={linkClasses}>
                  <Item label="My bookings" icon={<TicketIcon />} />
                </NavLink>
                {isAdmin ? (
                  <NavLink to="/admin" className={linkClasses}>
                    <Item label="Admin" icon={<GearIcon />} />
                  </NavLink>
                ) : null}
                <button
                  type="button"
                  onClick={logout}
                  className={`${itemBase} text-slate-600 hover:text-brand-700 sm:text-slate-300 sm:hover:bg-white/10 sm:hover:text-white`}
                >
                  <Item label="Sign out" icon={<SignOutIcon />} />
                </button>
              </nav>
            </>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-24 sm:pb-8">
        <Outlet />
      </main>
      <footer className="hidden border-t border-line py-6 text-center text-xs text-slate-500 sm:block">
        Ticketly · Event ticket booking
      </footer>
    </div>
  );
}
