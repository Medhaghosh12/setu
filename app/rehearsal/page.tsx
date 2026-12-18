"use client";
import { useEffect, useState } from "react";
import WhatsAppUpdate from "@/components/WhatsAppUpdate";
import Link from "next/link";
import { ArrowLeft, ArrowRight, AudioLines, RotateCcw } from "lucide-react";
import runs from "@/lib/voice/rehearsal.json";
import { fields, type Answers } from "@/lib/enquiries";
import "./rehearsal.css";

const labels: Record<string, string> = {
  unsent: "Case prepared",
  submitted: "Request accepted",
  connected: "Opening question",
  ended: "Conversation ended",
  failed: "Request rejected",
  "no-answer": "No answer",
  results: "Practice answers",
};
const notes: Record<string, string> = {
  unsent:
    "The shortlist is saved. The person making the request has to confirm before the demo can proceed.",
  submitted: "The test provider accepted the request. Nobody has answered yet.",
  ended:
    "The session ended. The answers arrive in a separate report, so the comparison still shows unknowns.",
  failed:
    "The test provider declined this request. No conversation took place and no availability was recorded.",
  "no-answer":
    "Nobody picked up. Every availability and cost question remains unanswered.",
  results:
    "Only explicit replies appear below. Missing or ambiguous details stay unknown.",
};
export default function Rehearsal() {
  const [selected, pick] = useState(0);
  const [position, move] = useState(0);
  const [shortcut, setShortcut] = useState(false);
  useEffect(() => {
    // The shortcut always opens the same fictional comparison. Never take message data from the URL.
    if (
      new URLSearchParams(window.location.search).get("step") === "whatsapp"
    ) {
      setShortcut(true);
      move(runs[0].steps.length);
    }
  }, []);
  const run = runs[selected];
  const steps = run.answers ? [...run.steps, "results"] : run.steps;
  const current = steps[position];
  const answers: Answers | undefined =
    current === "results" ? (run.answers as Answers) : undefined;
  const last = position === steps.length - 1;
  return (
    <div className="wrap rehearsal">
      <Link className="text-link" href="/enquiries/">
        <ArrowLeft size={18} /> Saved enquiries
      </Link>
      <div className="rehearsal-heading">
        <h1>
          Voice <span>rehearsal.</span>
        </h1>
        <p>
          Replay a fictional enquiry and preview a WhatsApp update. SETU won’t
          call anyone, send messages or change your account.
        </p>
      </div>
      <div className="run-choices" role="group" aria-label="Practice scenarios">
        {runs.map((r, i) => (
          <button
            key={r.title}
            aria-pressed={selected === i}
            onClick={() => {
              setShortcut(false);
              pick(i);
              move(0);
            }}
          >
            {r.title}
          </button>
        ))}
      </div>
      <div className="run-grid">
        <section className="run-story">
          <div className="eyebrow">
            <AudioLines size={22} aria-hidden="true" /> Fictional case ·{" "}
            {run.input.language}
          </div>
          <h2>{run.branch}</h2>
          <p>
            {[
              run.input.context,
              run.input.specialty,
              run.input.bed,
              run.input.coverage || "No plan",
            ].join(" · ")}
          </p>
          <ol className="run-progress" aria-label="Rehearsal steps">
            {steps.map((s, i) => (
              <li
                key={s}
                aria-current={i === position ? "step" : undefined}
                className={i <= position ? "seen" : ""}
              >
                <span className="sr-only">{labels[s]}</span>
              </li>
            ))}
          </ol>
          <div aria-live="polite" aria-atomic="true">
            <h3>
              {position + 1} / {steps.length} · {labels[current]}
            </h3>
            {current === "connected" ? (
              <blockquote lang={run.input.language === "Hindi" ? "hi" : "en"}>
                “{run.greeting}”
              </blockquote>
            ) : (
              <p>{notes[current]}</p>
            )}
          </div>
          <div className="run-actions">
            <button
              className="btn"
              onClick={() => {
                setShortcut(false);
                move(last ? 0 : position + 1);
              }}
            >
              {last ? (
                <>
                  Replay <RotateCcw size={18} />
                </>
              ) : (
                <>
                  Next step <ArrowRight size={18} />
                </>
              )}
            </button>
            {position > 0 && (
              <button
                className="text-link"
                onClick={() => {
                  setShortcut(false);
                  move(position - 1);
                }}
              >
                Back
              </button>
            )}
          </div>
        </section>
        <section className="run-results">
          <div className="eyebrow">Sample comparison</div>
          <h2>What we heard</h2>
          <dl>
            {(Object.keys(fields) as (keyof Answers)[])
              .filter(
                (key) =>
                  run.input.coverage ||
                  ![
                    "scheme",
                    "cashless",
                    "approval",
                    "cashless_deposit",
                  ].includes(key),
              )
              .map((key) => {
                const v = answers?.[key];
                return (
                  <div key={key}>
                    <dt>{fields[key]}</dt>
                    <dd className={v === undefined ? "hint" : ""}>
                      {typeof v === "number"
                        ? "₹" + v.toLocaleString("en-IN")
                        : v === "yes"
                          ? "Yes"
                          : v === "no"
                            ? "No"
                            : "Unknown"}
                    </dd>
                  </div>
                );
              })}
          </dl>
          <p className="hint">
            This replay uses saved test events. No hospital has confirmed a bed,
            insurance or admission.
          </p>
          {answers && (
            <WhatsAppUpdate
              language={run.input.language}
              initiallyOpen={shortcut}
            />
          )}
        </section>
      </div>
    </div>
  );
}
