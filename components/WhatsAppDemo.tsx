"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCheck,
  Pause,
  Play,
  RotateCcw,
  Check,
  Volume2,
  VolumeX,
  ArrowRight,
  BadgeCheck,
  MoreVertical,
  Send,
} from "lucide-react";
import {
  emergencies,
  wards,
  supports,
  bloodGroups,
  hospitalTypes,
  specialists,
} from "@/lib/request-options";
import { coverageGroups } from "@/lib/coverage";
import "./whatsapp-demo.css";

type Question = {
  key: string;
  text: string;
  options: string[];
  sample: string | string[];
  multi?: boolean;
  typed?: boolean;
  optional?: boolean;
};
const questions: Question[] = [
  {
    key: "chatLanguage",
    text: "Which language would you prefer for this chat?",
    options: ["English", "Hindi", "Kannada"],
    sample: "English",
  },
  {
    key: "who",
    text: "Who needs care?",
    options: ["Myself", "Family or friend", "Someone else"],
    sample: "Family or friend",
  },
  {
    key: "location",
    typed: true,
    text: "Where is care needed?",
    options: [],
    sample: "Indiranagar, Bengaluru",
  },
  {
    key: "patientName",
    typed: true,
    optional: true,
    text: "What is the patient’s first name? This is optional.",
    options: [],
    sample: "Arun",
  },
  {
    key: "patientAge",
    typed: true,
    optional: true,
    text: "How old is the patient, in completed years? This is optional.",
    options: [],
    sample: "58",
  },
  {
    key: "context",
    text: "What type of emergency? Select all that apply, or Not sure.",
    options: [...emergencies],
    sample: ["Road accident"],
    multi: true,
  },
  {
    key: "detail",
    typed: true,
    text: "Tell me what happened.",
    options: [],
    sample: "A fall with a suspected ankle fracture",
  },
  {
    key: "bed",
    text: "Any bed or ward preference? This is optional.",
    options: [...wards, "Skip bed preference"],
    sample: "ICU",
  },
  {
    key: "support",
    text: "Any additional support? Select all that apply, then confirm.",
    options: [...supports, "None / not sure"],
    sample: ["Ventilator support", "Oxygen support"],
    multi: true,
  },
  {
    key: "bloodGroup",
    text: "Which blood group should I check? This is optional.",
    options: [...bloodGroups, "Skip blood group"],
    sample: "O+",
  },
  {
    key: "coverage",
    text: "Any health card or insurance to check? This is optional.",
    options: [
      ...coverageGroups.flatMap(([, plans]) => [...plans]),
      "Skip insurance",
    ],
    sample: "Activ One",
  },
  {
    key: "coverageOther",
    typed: true,
    optional: true,
    text: "Which plan should I enquire about?",
    options: [],
    sample: "Example Health Plan",
  },
  {
    key: "hospital",
    text: "Which hospitals do you prefer? Select all that apply.",
    options: ["All hospitals", ...hospitalTypes],
    sample: ["Private"],
    multi: true,
  },
  {
    key: "specialty",
    text: "Any specialist preference? This is optional.",
    options: [...specialists, "Skip specialist preference"],
    sample: "Emergency & Trauma",
  },
  {
    key: "budget",
    text: "Maximum admission deposit? This is optional.",
    options: [
      "No upfront payment",
      "Up to ₹10,000",
      "Up to ₹25,000",
      "Up to ₹50,000",
      "Up to ₹1,00,000",
      "No limit",
      "Skip budget",
    ],
    sample: "Up to ₹25,000",
  },
  {
    key: "updates",
    text: "Where would you like the comparison?",
    options: ["Here on WhatsApp", "View in SETU"],
    sample: "Here on WhatsApp",
  },
];
function applicable(key: string, answers: Record<string, Reply>) {
  if (key === "bloodGroup")
    return answers.support?.includes("Blood availability");
  if (key === "detail") return answers.context?.includes("Other");
  if (key === "coverageOther")
    return (
      typeof answers.coverage === "string" &&
      /Other|Employer-provided/.test(answers.coverage)
    );
  if (key === "budget")
    return !(
      Array.isArray(answers.hospital) &&
      answers.hospital.length === 1 &&
      answers.hospital[0] === "Government"
    );
  return true;
}
type Reply = string | string[];
type Message = { from: "you" | "setu" | "thinking"; text: string };
function ping(context: AudioContext, sent: boolean) {
  if (context.state !== "running") return;
  const start = context.currentTime;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.035, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.19);
  gain.connect(context.destination);
  const tone = context.createOscillator();
  tone.type = "sine";
  tone.frequency.setValueAtTime(sent ? 740 : 988, start);
  tone.frequency.setValueAtTime(sent ? 880 : 1318, start + 0.075);
  tone.connect(gain);
  tone.start(start);
  tone.stop(start + 0.2);
  tone.onended = () => {
    tone.disconnect();
    gain.disconnect();
  };
}
const initial: Message[] = [
  { from: "you", text: "Hi, I would like to make an enquiry." },
  { from: "setu", text: questions[0].text },
];
const display = (reply: Reply) =>
  Array.isArray(reply) ? reply.join(", ") : reply;
function summary(answers: Record<string, Reply>) {
  const context = display(answers.context);
  const care =
    answers.specialty &&
    !["Not sure", "Other", "Skip specialist preference"].includes(
      display(answers.specialty),
    )
      ? display(answers.specialty) + " assessment"
      : "emergency assessment";
  const support = Array.isArray(answers.support)
    ? answers.support.filter((v) => v !== "None / not sure")
    : [];
  const coverage = answers.coverageOther || answers.coverage;
  const insurance =
    coverage &&
    !["Skip insurance", "No health insurance", "Not sure"].includes(
      display(coverage),
    );
  const government =
    Array.isArray(answers.hospital) &&
    answers.hospital.length === 1 &&
    answers.hospital[0] === "Government";
  const budget =
    answers.budget === "No upfront payment"
      ? 0
      : typeof answers.budget === "string" && answers.budget.startsWith("Up to")
        ? Number(answers.budget.replace(/[^0-9]/g, ""))
        : undefined;
  const bed = ["Not sure", "Skip bed preference"].includes(display(answers.bed))
    ? "No specific bed was requested."
    : display(answers.bed) + " is reported available.";
  const money = (cost: number) =>
    government
      ? "Deposit questions were skipped for your government-only preference."
      : "The estimated initial deposit is ₹" +
        cost.toLocaleString("en-IN") +
        (budget === undefined
          ? "."
          : cost <= budget
            ? ", within your selected budget."
            : ", above your selected budget.");
  return (
    "Here’s your hospital comparison.\n\nFor " +
    display(answers.location) +
    " · " +
    context +
    "\nHospital preference: " +
    display(answers.hospital) +
    "\nChat language preference: " +
    display(answers.chatLanguage) +
    "\nUpdate preference: " +
    display(answers.updates) +
    (answers.detail ? "\nReported situation: " + display(answers.detail) : "") +
    (answers.bloodGroup
      ? "\nBlood group preference: " + display(answers.bloodGroup)
      : "") +
    "\n\n1. Lakeview Medical Centre — closer match\nThe enquiry responses indicate immediate " +
    care +
    ". " +
    bed +
    (support.length
      ? " Requested support: " + support.join(", ") + " — reported available."
      : " No specific support was requested.") +
    (insurance
      ? " Acceptance and cashless treatment for " +
        display(coverage) +
        " remain unconfirmed."
      : " Insurance was not requested.") +
    " " +
    money(15000) +
    "\n\n2. Riverside Medical Centre\nThe enquiry responses indicate " +
    care +
    ", but requested bed and support availability remain unconfirmed. " +
    (insurance
      ? "Insurance and cashless treatment are also unconfirmed. "
      : "") +
    money(25000) +
    "\n\nAvailability, coverage and costs can change. Confirm directly with the hospital before travelling. No bed is reserved."
  );
}
export default function WhatsAppDemo() {
  const [messages, setMessages] = useState<Message[]>(initial);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Reply>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [phase, setPhase] = useState<
    "answer" | "drafting" | "ready" | "typing" | "thinking" | "done"
  >("answer");
  const [playing, setPlaying] = useState(false);
  const [stepping, setStepping] = useState(false);
  const [draft, setDraft] = useState<Reply | null>(null);
  const [draftText, setDraftText] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const lastSound = useRef(initial.length);
  const [sound, setSound] = useState(false);
  const [audioError, setAudioError] = useState("");
  async function toggleSound() {
    if (sound) {
      setSound(false);
      return;
    }
    try {
      const context = audio.current || new AudioContext();
      audio.current = context;
      await context.resume();
      if (context.state !== "running") throw new Error("Audio unavailable");
      setAudioError("");
      setSound(true);
      ping(context, false);
    } catch {
      setAudioError("Sound is unavailable in this browser.");
    }
  }
  useEffect(() => {
    const added = messages.length > lastSound.current;
    lastSound.current = messages.length;
    const latest = messages[messages.length - 1];
    if (added && sound && audio.current)
      ping(audio.current, latest.from === "you");
  }, [messages.length, sound]);
  useEffect(
    () => () => {
      const context = audio.current;
      audio.current = null;
      if (context && context.state !== "closed")
        void context.close().catch(() => {});
    },
    [],
  );
  const question = questions[step];
  function prepare(reply: Reply, manual = true) {
    if (phase !== "answer") return;
    if (!question.typed || display(reply).startsWith("Skip")) {
      submit(reply, manual);
      return;
    }
    if (manual) {
      setPlaying(false);
      setStepping(false);
    }
    setDraft(reply);
    setDraftText("");
    setPhase("drafting");
  }
  function submit(reply: Reply, manual = true) {
    if (!["answer", "drafting", "ready"].includes(phase)) return;
    if (manual) {
      setPlaying(false);
      setStepping(false);
    }
    setAnswers((previous) => ({ ...previous, [question.key]: reply }));
    setMessages((previous) => [
      ...previous,
      { from: "you", text: display(reply) },
    ]);
    setSelected([]);
    setDraft(null);
    setDraftText("");
    setPhase("typing");
  }
  useEffect(() => {
    if (phase !== "answer" || !question.typed) return;
    const timer = window.setTimeout(
      () => prepare(question.sample, false),
      playing ? 1800 : 500,
    );
    return () => window.clearTimeout(timer);
  }, [phase, step, playing]);
  useEffect(() => {
    if (phase !== "drafting" || !draft) return;
    const text = display(draft);
    let count = 0;
    const timer = window.setInterval(() => {
      count = Math.min(
        text.length,
        count + Math.max(1, Math.ceil(text.length / 18)),
      );
      setDraftText(text.slice(0, count));
      if (count === text.length) {
        window.clearInterval(timer);
        setPhase("ready");
      }
    }, 45);
    return () => window.clearInterval(timer);
  }, [phase, draft]);
  useEffect(() => {
    if (!playing || phase !== "ready" || !draft) return;
    const timer = window.setTimeout(() => submit(draft, false), 700);
    return () => window.clearTimeout(timer);
  }, [playing, phase, draft]);
  function advance() {
    if (phase === "thinking") {
      setMessages((previous) => [
        ...previous,
        { from: "setu", text: summary(answers) },
      ]);
      setPhase("done");
      setPlaying(false);
    } else if (
      !questions.some((q, index) => index > step && applicable(q.key, answers))
    ) {
      setMessages((previous) => [
        ...previous,
        {
          from: "thinking",
          text: "Finding nearby hospitals and gathering enquiry responses…",
        },
      ]);
      setPhase("thinking");
    } else {
      const next = questions.findIndex(
        (q, index) => index > step && applicable(q.key, answers),
      );
      setStep(next);
      setMessages((previous) => [
        ...previous,
        { from: "setu", text: questions[next].text },
      ]);
      setPhase("answer");
    }
  }
  function nextMessage() {
    setPlaying(false);
    setStepping(true);
    if (phase === "answer")
      submit(
        question.multi && selected.length ? selected : question.sample,
        false,
      );
    else if ((phase === "drafting" || phase === "ready") && draft)
      submit(draft, false);
    else if (phase !== "done") advance();
  }
  useEffect(() => {
    if (stepping || (phase !== "typing" && phase !== "thinking")) return;
    const timer = window.setTimeout(
      advance,
      phase === "thinking" ? 2400 : 1000,
    );
    return () => window.clearTimeout(timer);
  }, [phase, step, answers, stepping]);
  useEffect(() => {
    if (!playing || phase !== "answer") return;
    const timer = window.setTimeout(
      () => prepare(question.sample, false),
      2400,
    );
    return () => window.clearTimeout(timer);
  }, [playing, phase, step]);
  useEffect(() => {
    const panel = scroll.current;
    if (panel)
      panel.scrollTop =
        (panel.lastElementChild as HTMLElement | null)?.offsetTop ??
        panel.scrollHeight;
  }, [messages.length, phase]);
  function toggle(option: string) {
    setPlaying(false);
    const exclusive =
      question.key === "context"
        ? "Not sure"
        : question.key === "hospital"
          ? "All hospitals"
          : "None / not sure";
    setSelected((previous) =>
      option === exclusive
        ? previous.includes(option)
          ? []
          : [option]
        : previous.includes(option)
          ? previous.filter((v) => v !== option)
          : [...previous.filter((v) => v !== exclusive), option],
    );
  }
  function reset() {
    setPlaying(false);
    setStepping(false);
    setStep(0);
    setAnswers({});
    setSelected([]);
    setDraft(null);
    setDraftText("");
    setMessages(initial);
    setPhase("answer");
  }
  return (
    <div className="wa-demo">
      <p className="wa-demo-caption">
        Fictional walkthrough. All details and verification marks are
        illustrative. No calls or messages are sent.
      </p>
      <div className="wa-demo-phone">
        <div className="wa-demo-status" aria-hidden="true">
          <span>9:41</span>
          <span className="wa-demo-speaker" />
          <span className="wa-demo-battery" />
        </div>
        <div className="wa-demo-header">
          <span className="wa-demo-avatar">
            <span className="wa-demo-logo" role="img" aria-label="SETU logo">
              <img src="/art/AubergineRibbon.svg" alt="" />
              <img src="/art/GreenRibbon.svg" alt="" />
            </span>
          </span>
          <div>
            <strong>
              SETU{" "}
              <BadgeCheck
                className="wa-demo-verified"
                size={16}
                aria-label="Illustrative verification badge"
              />
            </strong>
            <small>Care coordination</small>
          </div>
          <details
            className="wa-demo-menu"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node))
                event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary aria-label="Conversation options">
              <MoreVertical size={21} />
            </summary>
            <div>
              <button
                onClick={(event) => {
                  reset();
                  event.currentTarget.closest("details")!.open = false;
                }}
              >
                Restart conversation
              </button>
              <button
                onClick={(event) => {
                  void toggleSound();
                  event.currentTarget.closest("details")!.open = false;
                }}
              >
                {sound ? "Mute sounds" : "Enable sounds"}
              </button>
            </div>
          </details>
        </div>
        <div
          className="wa-demo-thread"
          ref={scroll}
          role="log"
          aria-label="Sample WhatsApp conversation"
          aria-live="polite"
          aria-relevant="additions"
        >
          <p className="wa-demo-day">Today</p>
          {messages.map((message, index) => (
            <div
              key={index}
              className={"wa-demo-message wa-demo-" + message.from}
            >
              <span className="sr-only">
                {message.from === "you" ? "You: " : "SETU: "}
              </span>
              <p>{message.text}</p>
              {message.from === "you" && (
                <CheckCheck size={15} aria-label="Sent" />
              )}
            </div>
          ))}
          {phase === "answer" && !question.typed && (
            <div
              className="wa-demo-options"
              role="group"
              aria-label={question.text}
            >
              <span className="wa-demo-option-hint">
                {question.multi ? "Select all that apply" : "Tap an option"}
              </span>
              {question.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={
                    question.multi ? selected.includes(option) : undefined
                  }
                  onClick={() =>
                    question.multi ? toggle(option) : prepare(option)
                  }
                >
                  {question.multi && (
                    <span className="wa-demo-checkbox" aria-hidden="true">
                      {selected.includes(option) && <Check size={14} />}
                    </span>
                  )}
                  {option}
                </button>
              ))}
              {question.multi && (
                <button
                  className="wa-demo-confirm"
                  disabled={!selected.length}
                  onClick={() => prepare(selected)}
                >
                  {question.key === "support"
                    ? "Confirm support"
                    : question.key === "context"
                      ? "Confirm emergency"
                      : "Confirm hospitals"}
                </button>
              )}
            </div>
          )}
          {question.typed &&
            question.optional &&
            ["answer", "drafting", "ready"].includes(phase) && (
              <div className="wa-demo-optional">
                <button
                  type="button"
                  className="text-link"
                  onClick={() =>
                    submit(
                      question.key === "coverageOther"
                        ? "Skip insurance"
                        : "Skip",
                    )
                  }
                >
                  Skip
                </button>
              </div>
            )}
          {phase === "typing" && (
            <div className="wa-demo-message" role="status">
              SETU is typing…
            </div>
          )}
        </div>
        <div className="wa-demo-composer">
          <input
            aria-label="Message"
            readOnly
            inputMode="none"
            value={draftText}
            placeholder={phase === "done" ? "Comparison received" : "Message"}
          />
          <button
            type="button"
            aria-label="Send message"
            disabled={phase !== "ready" || !draft}
            onClick={() => draft && submit(draft)}
          >
            <Send size={19} />
          </button>
        </div>
        <div className="wa-demo-home" aria-hidden="true">
          <span />
        </div>
      </div>
      <div className="wa-demo-controls">
        <button
          type="button"
          className="text-link"
          aria-pressed={sound}
          aria-label={
            sound ? "Mute notification sounds" : "Enable notification sounds"
          }
          onClick={() => void toggleSound()}
        >
          {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          {sound ? "Sound on" : "Sound off"}
        </button>
        {phase === "done" ? (
          <button className="btn" onClick={reset}>
            <RotateCcw size={17} /> Start again
          </button>
        ) : (
          <>
            <button
              className="text-link"
              onClick={() => {
                setStepping(playing);
                setPlaying(!playing);
              }}
            >
              {playing ? <Pause size={17} /> : <Play size={17} />}{" "}
              {playing ? "Pause sample" : "Play sample for me"}
            </button>
            <button className="text-link" onClick={nextMessage}>
              Next message <ArrowRight size={16} />
            </button>
          </>
        )}
      </div>
      {audioError && (
        <p className="wa-demo-caption" role="status">
          {audioError}
        </p>
      )}
    </div>
  );
}
