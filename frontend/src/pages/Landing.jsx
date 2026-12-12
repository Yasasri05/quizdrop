import { Link } from "react-router-dom";
import { Logo, useUser } from "../App";

const steps = [
  ["Ask Claude", "“Make a 15-question test on Unit 3 from these notes.” Attach a PDF, a photo of the textbook, or just name the topic."],
  ["It lands in QuizDrop", "Claude writes the questions and saves them to your account as a draft, with answers and explanations."],
  ["You check and edit", "Fix a word, swap an answer, add a question. Then publish and share one link with your class."],
  ["Students take it, auto-graded", "Results, class average and topic-wise weak spots, live. Ask Claude to analyse them for you."],
];

export default function Landing() {
  const { user } = useUser();
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <div className="flex gap-2">
          {user ? (
            <Link to="/app" className="btn-primary">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/signup" className="btn-primary">Start free</Link>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 md:pt-20">
        <div className="grid items-center gap-12 md:grid-cols-[1.15fr_1fr]">
          <div>
            <span className="pill bg-drop/10 text-drop-dark">Works with your Claude plan</span>
            <h1 className="mt-4 text-5xl font-extrabold leading-[1.02] tracking-tight md:text-6xl">
              Claude writes the test.<br />
              <span className="text-drop">QuizDrop runs it.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink/70">
              Teachers and coaching institutes turn notes into a live, auto-graded test in two minutes.
              Claude does the writing. QuizDrop hosts it for your whole class, grades every answer and
              keeps the results.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="btn-accent px-6 py-3 text-base">Create free account</Link>
              <Link to="/login" className="btn-ghost px-6 py-3 text-base">Try the demo</Link>
            </div>
            <p className="mt-3 text-xs text-ink/50">No AI inside QuizDrop. Your own Claude does the thinking, so we stay cheap.</p>
          </div>

          <div className="card relative rotate-1 p-5">
            <div className="rounded-xl bg-ink p-4 text-sm text-white/90">
              <div className="mb-2 text-xs uppercase tracking-wide text-white/40">You → Claude</div>
              Make a 10-question MCQ test on photosynthesis for Class 7 from my notes and save it to QuizDrop.
            </div>
            <div className="my-3 flex items-center gap-2 text-xs text-ink/50">
              <span className="h-px flex-1 bg-ink/10" /> create_quiz via MCP <span className="h-px flex-1 bg-ink/10" />
            </div>
            <div className="rounded-xl border border-ink/10 p-4">
              <div className="flex items-center justify-between">
                <div className="font-display font-bold">Photosynthesis: Class 7</div>
                <span className="pill bg-amber-100 text-amber-800">Draft</span>
              </div>
              <div className="mt-3 space-y-2 text-sm">
                <div className="font-medium">1. Where does photosynthesis happen?</div>
                {["Mitochondria", "Chloroplast", "Nucleus"].map((o, i) => (
                  <div key={o} className={`rounded-lg border px-3 py-1.5 ${i === 1 ? "border-emerald-400 bg-emerald-50" : "border-ink/10"}`}>{o}</div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <span className="btn-ghost py-1 text-xs">Edit</span>
                <span className="btn-accent py-1 text-xs">Publish & share</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-ink/10 bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-4">
          {steps.map(([t, d], i) => (
            <div key={t}>
              <div className="font-display text-3xl font-extrabold text-drop">{i + 1}</div>
              <h3 className="mt-1 text-lg font-bold">{t}</h3>
              <p className="mt-1 text-sm text-ink/65">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-ink/50">
        QuizDrop: made for teachers, tutors and coaching institutes.
      </footer>
    </div>
  );
}
