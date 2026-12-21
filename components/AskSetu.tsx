"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle, Minus, Volume2 } from "lucide-react";
import { Dialog } from "./Site";
import DictateButton from "./DictateButton";

export function AskTrigger({
  className = "text-link",
  children = "Ask SETU",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      className={className}
      onClick={() => window.dispatchEvent(new Event("setu:ask"))}
    >
      <MessageCircle size={18} aria-hidden="true" />
      {children}
    </button>
  );
}
const actions = [
  ["Find a nearby hospital", "/emergency/"],
  ["Check bed availability", "/emergency/"],
  ["Find a specialist", "/emergency/"],
  ["Check health card acceptance", "/emergency/"],
  ["Add my insurance details", "/wallet/upload/"],
  ["Find care for someone else", "/caregiver/"],
] as const;
export default function AskSetu() {
  const [open, setOpen] = useState(false),
    [footerVisible, setFooterVisible] = useState(false),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState("");
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("setu:ask", show);
    return () => window.removeEventListener("setu:ask", show);
  }, []);
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      setFooterVisible(entry.isIntersecting),
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  function respond() {
    const q = question.trim();
    if (!q) return;
    setAnswer(
      /insurance|card|cashless|scheme/i.test(q)
        ? "Select your plan in Hospital preferences. A directory listing does not confirm cashless approval; the hospital must confirm acceptance and eligibility."
        : /bed|doctor|available/i.test(q)
          ? "Start a hospital search using the patient’s location. Availability remains not confirmed until the hospital replies. SETU cannot reserve a bed."
          : /account|sign|download/i.test(q)
            ? "You can search without an account or download. Sign in to save enquiries and care profiles."
            : "I can guide you through SETU using the options above. Open-ended AI chat and automatic WhatsApp continuation are not connected yet. For a life-threatening emergency, call 112 now.",
    );
  }
  return (
    <>
      {!footerVisible && (
        <AskTrigger className="ask-floating">
          <span>Ask SETU</span>
        </AskTrigger>
      )}
      {open && (
        <Dialog title="Ask SETU" close={() => setOpen(false)}>
          <p className="eyebrow">Your healthcare navigation assistant</p>
          <p>Hi! How can I help you today?</p>
          <p>
            I can help you find hospitals, check health card acceptance and
            navigate SETU.
          </p>
          <strong>What would you like to do?</strong>
          <div className="ask-actions">
            {actions.map(([label, href]) => (
              <Link
                key={label}
                className="btn outline-btn"
                href={href}
                onClick={() => setOpen(false)}
              >
                {label}
              </Link>
            ))}
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              respond();
            }}
          >
            <label className="field">
              <span>Ask a question</span>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Type your question…"
                maxLength={1000}
              />
            </label>
            <DictateButton onText={setQuestion} />
            <button className="btn">Ask SETU →</button>
          </form>
          {answer && (
            <div className="preview-script" role="status">
              <p>{answer}</p>
              <button
                className="text-link"
                onClick={() => {
                  if ("speechSynthesis" in window) {
                    speechSynthesis.cancel();
                    speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
                  }
                }}
              >
                <Volume2 size={18} />
                Read aloud
              </button>
            </div>
          )}
          <button className="text-link" onClick={() => setOpen(false)}>
            <Minus size={18} />
            Minimise
          </button>
        </Dialog>
      )}
    </>
  );
}
