import { Link, NavLink } from "react-router";
import { useAuth } from "../auth/AuthContext";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto min-h-screen max-w-6xl px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-5">
        <div>
          <Link to="/" className="block">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--accent)]">
              Incubyte Kata
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink)]">
              Event Ticket Booking
            </h1>
          </Link>
        </div>
        <nav className="flex flex-wrap items-center gap-3 text-sm font-medium">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-full px-4 py-2 ${isActive ? "bg-[var(--ink)] text-white" : "border border-[var(--line)]"}`
            }
          >
            Events
          </NavLink>
          {user && (
            <NavLink
              to="/bookings"
              className={({ isActive }) =>
                `rounded-full px-4 py-2 ${isActive ? "bg-[var(--ink)] text-white" : "border border-[var(--line)]"}`
              }
            >
              My bookings
            </NavLink>
          )}
          {user?.role === "ADMIN" && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-full px-4 py-2 ${isActive ? "bg-[var(--ink)] text-white" : "border border-[var(--line)]"}`
              }
            >
              Admin
            </NavLink>
          )}
          {!user ? (
            <>
              <Link className="rounded-full border border-[var(--line)] px-4 py-2" to="/login">
                Log in
              </Link>
              <Link
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-white"
                style={{ color: "#fff" }}
                to="/register"
              >
                Register
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-sm text-[var(--muted)]">
                {user.name}{" "}
                <span className="text-xs uppercase text-[var(--accent)]">
                  ({user.role.toLowerCase()})
                </span>
              </span>
              <button
                className="rounded-full border border-[var(--line)] px-4 py-2"
                onClick={() => void logout()}
              >
                Log out
              </button>
            </div>
          )}
        </nav>
      </header>
      <main className="py-8">{children}</main>
    </div>
  );
}
