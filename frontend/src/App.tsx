import { Navigate, Route, Routes, useLocation } from "react-router";
import { Layout } from "./components/Layout";
import { useAuth } from "./auth/AuthContext";
import { EventsPage } from "./pages/EventsPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { BookingsPage } from "./pages/BookingsPage";
import { AdminPage } from "./pages/AdminPage";

function Protected({ children, role }: { children: React.ReactNode; role?: "ADMIN" | "USER" }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="p-8 text-[var(--muted)]">Loading...</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<EventsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/bookings"
          element={
            <Protected>
              <BookingsPage />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected role="ADMIN">
              <AdminPage />
            </Protected>
          }
        />
        <Route
          path="*"
          element={
            <div className="rounded-2xl border border-[var(--line)] bg-white/70 p-8">
              <h2 className="text-2xl font-semibold">Page not found</h2>
              <p className="mt-2 text-[var(--muted)]">The page you requested does not exist.</p>
            </div>
          }
        />
      </Routes>
    </Layout>
  );
}
