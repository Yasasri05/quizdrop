import { createContext, useContext, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api } from "./api";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Editor from "./pages/Editor";
import Results from "./pages/Results";
import TakeQuiz from "./pages/TakeQuiz";

const UserCtx = createContext(null);
export const useUser = () => useContext(UserCtx);

export function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <path d="M16 3c5 7 9 11.5 9 16.5a9 9 0 1 1-18 0C7 14.5 11 10 16 3z" fill="#f97316" />
        <path d="M12.5 19.5l2.5 2.5 5-5" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      QuizDrop
    </span>
  );
}

function AppShell({ children }) {
  const { user, setUser } = useUser();
  const nav = useNavigate();
  const logout = async () => {
    await api.post("/api/auth/logout");
    setUser(null);
    nav("/");
  };
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/app"><Logo /></Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink/60 sm:inline">{user?.name}</span>
            <button className="btn-ghost" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}

function Protected({ children }) {
  const { user, loading } = useUser();
  if (loading) return <div className="p-10 text-center text-ink/50">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get("/api/me").then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);
  return (
    <UserCtx.Provider value={{ user, setUser, loading }}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/signup" element={<Auth mode="signup" />} />
        <Route path="/q/:slug" element={<TakeQuiz />} />
        <Route path="/app" element={<Protected><Dashboard /></Protected>} />
        <Route path="/app/quiz/:id" element={<Protected><Editor /></Protected>} />
        <Route path="/app/quiz/:id/results" element={<Protected><Results /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </UserCtx.Provider>
  );
}
