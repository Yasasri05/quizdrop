import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";

const LETTERS = "ABCDEF";

function Stat({ label, value }) {
  return (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className="font-display text-3xl font-extrabold">{value ?? "–"}</div>
    </div>
  );
}

function Bar({ pct }) {
  const color = pct == null ? "bg-ink/10" : pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-ink/5"><div className={`h-2 rounded-full ${color}`} style={{ width: `${pct ?? 0}%` }} /></div>
      <span className="w-10 text-right text-xs font-semibold tabular-nums">{pct == null ? "–" : `${pct}%`}</span>
    </div>
  );
}

export default function Results() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const load = () => api.get(`/api/quizzes/${id}/results`).then(setR).catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [id]);
  if (error) return <div className="card p-8 text-center text-red-700">{error}</div>;
  if (!r) return <div className="text-ink/50">Loading…</div>;

  return (
    <div className="space-y-6">
      <Link to={`/app/quiz/${id}`} className="text-sm text-ink/55 hover:text-ink">← Back to editor</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{r.title}</h1>
          <p className="text-ink/60">Results update live. Ask Claude to “analyse results of quiz #{id}” for teaching tips.</p>
        </div>
        <a className="btn-ghost" href={`/api/quizzes/${id}/results.csv`}>Download CSV</a>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Responses" value={r.submission_count} />
        <Stat label="Class average" value={r.average_percent != null ? `${r.average_percent}%` : null} />
        <Stat label="Highest" value={r.highest_percent != null ? `${r.highest_percent}%` : null} />
        <Stat label="Lowest" value={r.lowest_percent != null ? `${r.lowest_percent}%` : null} />
      </div>

      {r.topics.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-bold">By topic</h2>
          <div className="space-y-2">
            {r.topics.map((t) => (
              <div key={t.topic} className="grid grid-cols-[160px_1fr] items-center gap-3 text-sm">
                <span className="truncate">{t.topic}</span><Bar pct={t.percent_correct} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-bold">By question</h2>
          <div className="space-y-4">
            {r.questions.map((q) => (
              <div key={q.number} className="text-sm">
                <div className="mb-1 font-medium">{q.number}. {q.text}</div>
                <Bar pct={q.percent_correct} />
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink/55">
                  {q.options.map((o, j) => (
                    <span key={j} className={j === q.correct_index ? "font-semibold text-emerald-700" : ""}>
                      {LETTERS[j]}: {q.option_counts[j]}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card overflow-hidden">
          <h2 className="p-5 pb-3 text-lg font-bold">Students</h2>
          {r.submissions.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-ink/55">No responses yet. Share the student link to start.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-ink/5 text-left text-xs uppercase tracking-wide text-ink/55">
                <tr><th className="px-5 py-2">Name</th><th className="py-2">Roll no</th><th className="py-2">Score</th><th className="px-5 py-2 text-right">%</th></tr>
              </thead>
              <tbody>
                {r.submissions.map((s) => (
                  <tr key={s.id} className="border-t border-ink/5">
                    <td className="px-5 py-2 font-medium">{s.student_name}</td>
                    <td className="py-2 text-ink/60">{s.roll_no || "–"}</td>
                    <td className="py-2 tabular-nums">{s.score}/{s.total}</td>
                    <td className="px-5 py-2 text-right font-semibold tabular-nums">{s.percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
