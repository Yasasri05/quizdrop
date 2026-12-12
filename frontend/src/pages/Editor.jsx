import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { CopyBox } from "./Dashboard";

const LETTERS = "ABCDEF";
const blankQuestion = () => ({ text: "", options: ["", ""], correct_index: 0, explanation: "", topic: "", points: 1 });

function QuestionCard({ q, i, count, onChange, onMove, onDelete }) {
  const set = (patch) => onChange({ ...q, ...patch });
  const setOption = (j, v) => set({ options: q.options.map((o, k) => (k === j ? v : o)) });
  const removeOption = (j) => {
    const options = q.options.filter((_, k) => k !== j);
    let ci = q.correct_index;
    if (j === ci) ci = 0; else if (j < ci) ci -= 1;
    set({ options, correct_index: ci });
  };
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-display text-lg font-bold text-drop">Q{i + 1}</span>
        <div className="flex gap-1 text-sm">
          <button className="btn-ghost px-2 py-1" disabled={i === 0} onClick={() => onMove(-1)} title="Move up">↑</button>
          <button className="btn-ghost px-2 py-1" disabled={i === count - 1} onClick={() => onMove(1)} title="Move down">↓</button>
          <button className="btn-danger px-2 py-1" onClick={onDelete} disabled={count === 1}>Delete</button>
        </div>
      </div>
      <textarea className="input min-h-[60px] text-base" placeholder="Question text" value={q.text} onChange={(e) => set({ text: e.target.value })} />
      <div className="mt-3 space-y-2">
        {q.options.map((o, j) => (
          <div key={j} className={`flex items-center gap-2 rounded-xl border p-1.5 pl-3 ${q.correct_index === j ? "border-emerald-400 bg-emerald-50" : "border-ink/10"}`}>
            <input type="radio" name={`correct-${i}`} checked={q.correct_index === j} onChange={() => set({ correct_index: j })} className="accent-emerald-600" title="Mark as correct answer" />
            <span className="w-4 text-xs font-bold text-ink/50">{LETTERS[j]}</span>
            <input className="flex-1 bg-transparent px-1 py-1 text-sm outline-none" placeholder={`Option ${LETTERS[j]}`} value={o} onChange={(e) => setOption(j, e.target.value)} />
            {q.correct_index === j && <span className="pill bg-emerald-600 text-white">Correct</span>}
            {q.options.length > 2 && <button className="px-2 text-ink/40 hover:text-red-600" onClick={() => removeOption(j)} title="Remove option">✕</button>}
          </div>
        ))}
        {q.options.length < 6 && (
          <button className="text-sm font-semibold text-drop-dark" onClick={() => set({ options: [...q.options, ""] })}>+ Add option</button>
        )}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_90px]">
        <div><label className="label">Explanation (shown after submit)</label><input className="input" value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} /></div>
        <div><label className="label">Topic</label><input className="input" value={q.topic} onChange={(e) => set({ topic: e.target.value })} /></div>
        <div><label className="label">Marks</label><input className="input" type="number" min={1} max={10} value={q.points} onChange={(e) => set({ points: Number(e.target.value) || 1 })} /></div>
      </div>
    </div>
  );
}

export default function Editor() {
  const { id } = useParams();
  const nav = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => api.get(`/api/quizzes/${id}`).then((q) => { setQuiz(q); setDraft(structuredClone(q)); setDirty(false); }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (error && !quiz) return <div className="card p-8 text-center text-red-700">{error}</div>;
  if (!draft) return <div className="text-ink/50">Loading…</div>;

  const update = (patch) => { setDraft({ ...draft, ...patch }); setDirty(true); setMsg(""); };
  const setQ = (i, q) => update({ questions: draft.questions.map((x, k) => (k === i ? q : x)) });
  const moveQ = (i, d) => { const qs = [...draft.questions]; [qs[i], qs[i + d]] = [qs[i + d], qs[i]]; update({ questions: qs }); };
  const delQ = (i) => update({ questions: draft.questions.filter((_, k) => k !== i) });

  const save = async () => {
    setSaving(true); setError("");
    try {
      const q = await api.put(`/api/quizzes/${id}`, {
        title: draft.title, description: draft.description, time_limit_minutes: draft.time_limit_minutes || null,
        show_answers_after: draft.show_answers_after, questions: draft.questions,
      });
      setQuiz(q); setDraft(structuredClone(q)); setDirty(false); setMsg("Saved");
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const setStatus = async (patch) => {
    if (dirty) await save();
    const q = await api.post(`/api/quizzes/${id}/status`, patch);
    setQuiz(q); setDraft((d) => ({ ...d, published: q.published, accepting_responses: q.accepting_responses }));
  };
  const remove = async () => {
    if (!confirm(`Delete “${quiz.title}” and all its responses? This cannot be undone.`)) return;
    await api.del(`/api/quizzes/${id}`);
    nav("/app");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        <Link to="/app" className="text-sm text-ink/55 hover:text-ink">← All quizzes</Link>
        <div className="card space-y-3 p-5">
          <input className="w-full bg-transparent font-display text-3xl font-extrabold outline-none" value={draft.title} onChange={(e) => update({ title: e.target.value })} placeholder="Quiz title" />
          <textarea className="input" placeholder="Instructions for students (optional)" value={draft.description} onChange={(e) => update({ description: e.target.value })} />
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">Time limit
              <input className="input w-20 py-1" type="number" min={0} value={draft.time_limit_minutes || ""} placeholder="none" onChange={(e) => update({ time_limit_minutes: Number(e.target.value) || null })} /> min
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.show_answers_after} onChange={(e) => update({ show_answers_after: e.target.checked })} className="accent-drop" />
              Show answers to students after they submit
            </label>
          </div>
          {quiz.source === "claude" && <div className="text-xs font-semibold text-drop-dark">Made with Claude. Check it over, then publish.</div>}
        </div>

        {draft.questions.map((q, i) => (
          <QuestionCard key={q.id ?? `new-${i}`} q={q} i={i} count={draft.questions.length}
            onChange={(nq) => setQ(i, nq)} onMove={(d) => moveQ(i, d)} onDelete={() => delQ(i)} />
        ))}
        <button className="btn-ghost w-full py-3" onClick={() => update({ questions: [...draft.questions, blankQuestion()] })}>+ Add question</button>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card space-y-3 p-5">
          <button className="btn-primary w-full py-2.5" onClick={save} disabled={!dirty || saving}>
            {saving ? "Saving…" : dirty ? "Save changes" : msg || "All changes saved"}
          </button>
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div className="flex items-center justify-between border-t border-ink/10 pt-3 text-sm">
            <span>Status</span>
            <span className={`pill ${quiz.published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{quiz.published ? "Live" : "Draft"}</span>
          </div>
          {quiz.published ? (
            <>
              <label className="label">Share with students</label>
              <CopyBox value={quiz.share_url} />
              <a href={quiz.share_url} target="_blank" rel="noreferrer" className="btn-ghost w-full">Open student view ↗</a>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={quiz.accepting_responses} onChange={(e) => setStatus({ accepting_responses: e.target.checked })} className="accent-drop" />
                Accepting responses
              </label>
              <button className="btn-ghost w-full" onClick={() => setStatus({ published: false })}>Unpublish</button>
            </>
          ) : (
            <button className="btn-accent w-full py-2.5" onClick={() => setStatus({ published: true })}>Publish & get link</button>
          )}
        </div>
        <div className="card space-y-2 p-5 text-sm">
          <Link to={`/app/quiz/${id}/results`} className="btn-ghost w-full">Results ({quiz.submission_count})</Link>
          <button className="btn-danger w-full" onClick={remove}>Delete quiz</button>
          <p className="pt-2 text-xs text-ink/50">Tip: you can also ask Claude, “Change question 3 of quiz #{id} to be harder.”</p>
        </div>
      </aside>
    </div>
  );
}
