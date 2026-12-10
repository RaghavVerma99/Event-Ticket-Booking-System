import { Link, Route, Routes } from "react-router";

function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-10">
      <header className="flex items-center justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[var(--accent)]">
            Incubyte Kata
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[var(--ink)]">
            Event Ticket Booking
          </h1>
        </div>
        <nav className="flex items-center gap-3 text-sm font-medium">
          <Link className="rounded-full border border-[var(--line)] px-4 py-2" to="/login">
            Log in
          </Link>
          <Link className="rounded-full bg-[var(--ink)] px-4 py-2 text-white" to="/register">
            Register
          </Link>
        </nav>
      </header>

      <section className="grid flex-1 gap-8 py-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <p className="inline-flex rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-medium text-[var(--accent)]">
            Built test-first
          </p>
          <h2 className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Find the next room worth showing up for.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#4f5b66]">
            Browse upcoming events, book tickets with confidence, and manage your bookings in one
            place. The implementation is underway; this shell confirms the frontend toolchain.
          </p>
        </div>

        <div className="rounded-[2rem] border border-[var(--line)] bg-white/80 p-6 shadow-[0_20px_80px_rgba(24,33,43,0.08)] backdrop-blur">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#6a747d]">
            Next slices
          </p>
          <ul className="mt-4 space-y-3 text-[15px] text-[#39434d]">
            <li className="rounded-2xl bg-[#fbf8f2] px-4 py-3">Auth: register, login, session</li>
            <li className="rounded-2xl bg-[#fbf8f2] px-4 py-3">Events: list, search, admin CRUD</li>
            <li className="rounded-2xl bg-[#fbf8f2] px-4 py-3">Bookings: reserve, cancel, add seats</li>
          </ul>
        </div>
      </section>
    </main>
  );
}

function Placeholder({ title }: { title: string }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <Link className="text-sm font-medium text-[var(--accent)]" to="/">
        ← Back to events
      </Link>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 text-[#4f5b66]">This screen is next in the implementation plan.</p>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Placeholder title="Log in" />} />
      <Route path="/register" element={<Placeholder title="Create account" />} />
      <Route path="*" element={<Placeholder title="Page not found" />} />
    </Routes>
  );
}
