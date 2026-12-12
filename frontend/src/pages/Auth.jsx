import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Logo, useUser } from "../App";

export default function Auth({ mode }) {
  const { user, setUser } = useUser();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/app" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = await api.post(`/api/auth/${mode}`, form);
      setUser(me);
      nav("/app");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex justify-center"><Logo /></Link>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <h1 className="text-2xl font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          {mode === "signup" && (
            <div><label className="label">Your name</label><input className="input" value={form.name} onChange={set("name")} required /></div>
          )}
          <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={set("email")} required /></div>
          <div><label className="label">Password</label><input className="input" type="password" value={form.password} onChange={set("password")} required minLength={6} /></div>
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
          {mode === "login" ? (
            <>
              <button type="button" className="btn-ghost w-full" onClick={() => setForm({ ...form, email: "demo@quizdrop.app", password: "demo1234" })}>
                Fill in demo account
              </button>
              <p className="text-center text-sm text-ink/60">New here? <Link className="font-semibold text-drop-dark" to="/signup">Create an account</Link></p>
            </>
          ) : (
            <p className="text-center text-sm text-ink/60">Have an account? <Link className="font-semibold text-drop-dark" to="/login">Log in</Link></p>
          )}
        </form>
      </div>
    </div>
  );
}
