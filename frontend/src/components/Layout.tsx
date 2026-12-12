import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Button } from "./ui";

const linkClasses = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
  }`;

export function Layout() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
            <span aria-hidden="true" className="inline-block h-7 w-7 rounded-lg bg-gradient-to-br from-brand-500 to-fuchsia-500" />
            Ticketly
          </Link>
          {user ? (
            <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
              <NavLink to="/" end className={linkClasses}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={linkClasses}>
                My bookings
              </NavLink>
              {isAdmin ? (
                <NavLink to="/admin" className={linkClasses}>
                  Admin
                </NavLink>
              ) : null}
              <span className="mx-2 hidden text-sm font-medium text-slate-700 sm:inline">{user.name}</span>
              <Button variant="secondary" onClick={logout}>
                Sign out
              </Button>
            </nav>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Ticketly · Event ticket booking
      </footer>
    </div>
  );
}
