import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { ApiRequestError } from "../api/client";

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      nav(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-[2rem] border border-[var(--line)] bg-white/80 p-8 shadow-[0_20px_80px_rgba(24,33,43,0.08)]">
      <h2 className="text-3xl font-semibold tracking-tight">Log in</h2>
      <p className="mt-2 text-sm text-[var(--muted)]">Welcome back. Book your next event.</p>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Email</span>
          <input
            className="w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Password</span>
          <input
            className="w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && (
          <p className="rounded-xl bg-[#fdebea] px-4 py-3 text-sm text-[#9b2c2c]">{error}</p>
        )}
        <button
          disabled={busy}
          className="w-full rounded-xl bg-[var(--ink)] px-4 py-3 font-medium text-white disabled:opacity-60"
        >
          {busy ? "Logging in..." : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-[var(--muted)]">
        No account?{" "}
        <Link className="text-[var(--accent)] underline" to="/register">
          Register
        </Link>
      </p>
    </div>
  );
}
