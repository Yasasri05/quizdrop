import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useUser } from "../App";

export function CopyBox({ value, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={value} className="input font-mono text-xs" onFocus={(e) => e.target.select()} />
      <button
        className="btn-ghost shrink-0"
        onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      >{copied ? "Copied" : label}</button>
    </div>
  );
}

function ConnectClaude({ user, setUser }) {
  const [open, setOpen] = useState(false);
  const rotate = async () => {
    if (!confirm("Make a new key? Claude will need to be reconnected with the new URL.")) return;
    try { setUser(await api.post("/api/me/rotate-key")); } catch (e) { alert(e.message); }
  };
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-ink px-5 py-4 text-white">
        <div>
          <div className="font-display text-lg font-bold">Connect Claude to QuizDrop</div>
          <div className="text-sm text-white/60">One-time setup, about 1 minute. Then just ask Claude for a quiz.</div>
        </div>
        <button className="btn bg-white/10 text-white hover:bg-white/20" onClick={() => setOpen(!open)}>
          {open ? "Hide steps" : "Show steps"}
        </button>
      </div>
      <div className="space-y-3 p-5">
        <label className="label">Your personal MCP URL (keep it private)</label>
        <CopyBox value={user.mcp_url} label="Copy URL" />
        {open && (
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink/75">
            <li>Open <b>claude.ai</b> → <b>Settings</b> → <b>Connectors</b>.</li>
            <li>Click <b>Add custom connector</b>. Name it <b>QuizDrop</b> and paste the URL above. Click <b>Add</b>.</li>
            <li>In a new chat, open the <b>+ / tools</b> menu and make sure <b>QuizDrop</b> is switched on.</li>
            <li>Ask: <i>“Make a 10-question MCQ test on Newton's laws for Class 9 and save it to QuizDrop.”</i></li>
            <li>Refresh this page. Your quiz is here as a draft, ready to edit and publish.</li>
          </ol>
        )}
        <button className="text-xs text-ink/50 underline" onClick={rotate}>Regenerate key</button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, setUser } = useUser();
  const nav = useNavigate();
  const [quizzes, setQuizzes] = useState(null);

  const load = () => api.get("/api/quizzes").then(setQuizzes);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000); // new quizzes from Claude show up without a manual refresh
    return () => clearInterval(t);
  }, []);

  const newBlank = async () => {
    const q = await api.post("/api/quizzes", {
      title: "Untitled quiz",
      questions: [{ text: "New question", options: ["Option A", "Option B"], correct_index: 0 }],
    });
    nav(`/app/quiz/${q.id}`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Your quizzes</h1>
          <p className="text-ink/60">Ask Claude to make one, or start from scratch.</p>
        </div>
        <button className="btn-ghost" onClick={newBlank}>+ Blank quiz</button>
      </div>

      <ConnectClaude user={user} setUser={setUser} />

      {quizzes === null ? (
        <div className="text-ink/50">Loading…</div>
      ) : quizzes.length === 0 ? (
        <div className="card p-10 text-center text-ink/60">No quizzes yet. Ask Claude to make your first one.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((q) => (
            <div key={q.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/app/quiz/${q.id}`} className="font-display text-lg font-bold leading-tight hover:text-drop-dark">{q.title}</Link>
                <span className={`pill shrink-0 ${q.published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                  {q.published ? "Live" : "Draft"}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-ink/55">
                <span>{q.question_count} questions</span>·<span>{q.submission_count} responses</span>
                {q.source === "claude" && <><span>·</span><span className="font-semibold text-drop-dark">made with Claude</span></>}
              </div>
              <div className="mt-auto flex gap-2 pt-4">
                <Link to={`/app/quiz/${q.id}`} className="btn-ghost flex-1">Edit</Link>
                <Link to={`/app/quiz/${q.id}/results`} className="btn-ghost flex-1">Results</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
