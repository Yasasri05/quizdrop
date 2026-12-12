import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { Logo } from "../App";

const LETTERS = "ABCDEF";

function Timer({ minutes, onEnd }) {
  const [left, setLeft] = useState(minutes * 60);
  useEffect(() => {
    if (left <= 0) { onEnd(); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const m = Math.floor(left / 60), s = String(left % 60).padStart(2, "0");
  return <span className={`pill ${left < 60 ? "bg-red-100 text-red-700" : "bg-ink text-white"} tabular-nums`}>⏱ {m}:{s}</span>;
}

export default function TakeQuiz() {
  const { slug } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState("");
  const [student, setStudent] = useState({ name: "", roll: "" });
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get(`/api/public/${slug}`).then(setQuiz).catch((e) => setError(e.message)); }, [slug]);

  const submit = async () => {
    if (busy || result) return;
    setBusy(true);
    try {
      setResult(await api.post(`/api/public/${slug}/submit`, { student_name: student.name, roll_no: student.roll, answers }));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const shell = (children) => (
    <div className="min-h-screen">
      <header className="border-b border-ink/10 bg-white"><div className="mx-auto max-w-2xl px-4 py-3"><Logo className="text-lg" /></div></header>
      <main className="mx-auto max-w-2xl px-4 py-8">{children}</main>
      <footer className="pb-8 text-center text-xs text-ink/45">
        Made with <a href="/" className="font-semibold text-drop-dark">QuizDrop</a>. Teachers: turn your notes into a test in 2 minutes.
      </footer>
    </div>
  );

  if (error && !quiz) return shell(<div className="card p-8 text-center text-ink/70">{error}</div>);
  if (!quiz) return shell(<div className="text-ink/50">Loading…</div>);
  if (!quiz.accepting_responses && !result) return shell(<div className="card p-8 text-center"><h1 className="text-2xl font-bold">{quiz.title}</h1><p className="mt-2 text-ink/60">This quiz is closed. Ask your teacher.</p></div>);

  if (result) {
    return shell(
      <div className="space-y-4">
        <div className="card p-8 text-center">
          <div className="text-sm text-ink/60">{student.name}, your score</div>
          <div className="font-display text-6xl font-extrabold text-drop">{result.score}/{result.total}</div>
          <div className="mt-1 text-lg font-semibold">{result.percent}%</div>
          <p className="mt-3 text-sm text-ink/55">Your answers were sent to {quiz.teacher}.</p>
        </div>
        {result.review?.map((q) => (
          <div key={q.number} className="card p-5">
            <div className="font-medium">{q.number}. {q.text}</div>
            <div className="mt-2 space-y-1.5">
              {q.options.map((o, j) => {
                const right = j === q.correct_index, picked = j === q.chosen;
                return (
                  <div key={j} className={`rounded-lg border px-3 py-1.5 text-sm ${right ? "border-emerald-400 bg-emerald-50" : picked ? "border-red-300 bg-red-50" : "border-ink/10"}`}>
                    <b className="mr-2 text-ink/50">{LETTERS[j]}</b>{o}{right && " ✓"}{picked && !right && " ✗ (your answer)"}
                  </div>
                );
              })}
            </div>
            {q.explanation && <p className="mt-2 text-sm text-ink/65"><b>Why:</b> {q.explanation}</p>}
          </div>
        ))}
      </div>
    );
  }

  if (!started) {
    return shell(
      <form className="card space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); setStarted(true); }}>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink/50">From {quiz.teacher}</div>
          <h1 className="text-3xl font-extrabold">{quiz.title}</h1>
          {quiz.description && <p className="mt-2 whitespace-pre-line text-ink/70">{quiz.description}</p>}
          <p className="mt-2 text-sm text-ink/55">{quiz.questions.length} questions{quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} min time limit` : ""}</p>
        </div>
        <div><label className="label">Your name</label><input className="input" required value={student.name} onChange={(e) => setStudent({ ...student, name: e.target.value })} /></div>
        <div><label className="label">Roll number (optional)</label><input className="input" value={student.roll} onChange={(e) => setStudent({ ...student, roll: e.target.value })} /></div>
        <button className="btn-accent w-full py-3 text-base">Start quiz</button>
      </form>
    );
  }

  const answered = Object.keys(answers).length;
  return shell(
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-paper/95 px-4 py-3 backdrop-blur">
        <div className="text-sm font-semibold">{answered}/{quiz.questions.length} answered</div>
        {quiz.time_limit_minutes ? <Timer minutes={quiz.time_limit_minutes} onEnd={submit} /> : null}
      </div>
      {quiz.questions.map((q) => (
        <div key={q.id} className="card p-5">
          <div className="font-medium">{q.number}. {q.text}{q.points > 1 && <span className="ml-2 text-xs text-ink/50">({q.points} marks)</span>}</div>
          <div className="mt-3 space-y-2">
            {q.options.map((o, j) => (
              <label key={j} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition ${answers[q.id] === j ? "border-drop bg-drop/5" : "border-ink/10 hover:border-ink/30"}`}>
                <input type="radio" name={`q${q.id}`} checked={answers[q.id] === j} onChange={() => setAnswers({ ...answers, [q.id]: j })} className="accent-drop" />
                <b className="text-ink/50">{LETTERS[j]}</b>{o}
              </label>
            ))}
          </div>
        </div>
      ))}
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <button className="btn-accent w-full py-3 text-base" disabled={busy}
        onClick={() => { if (answered < quiz.questions.length && !confirm(`You answered ${answered} of ${quiz.questions.length}. Submit anyway?`)) return; submit(); }}>
        {busy ? "Submitting…" : "Submit answers"}
      </button>
    </div>
  );
}
