"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageCircle, Minus, Volume2 } from "lucide-react";
import { Dialog } from "./Site";
import DictateButton from "./DictateButton";
import ChoiceGroup from "./ChoiceGroup";
import SpecialtyPicker from "./SpecialtyPicker";
import CoveragePicker from "./CoveragePicker";
import LanguagePicker, { useWebsiteLanguage } from "./LanguagePicker";
import { wards } from "@/lib/request-options";
import { loadDraft, saveDraft, storageError } from "@/lib/session";
import { type CoverageKind } from "@/lib/coverage";
export function AskTrigger({
  className = "text-link",
  children = "Ask SETU",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event("setu:ask"))}
    >
      <MessageCircle size={20} aria-hidden="true" />
      {children}
    </button>
  );
}
const actions = [
  "Find a hospital",
  "Ask about beds",
  "Find a specialist",
  "Check a health card",
  "Add insurance details",
  "Help someone else",
] as const;
export default function AskSetu() {
  const [coverageCategory, setCoverageCategory] = useState<CoverageKind>();
  const [open, setOpen] = useState(false),
    [footerVisible, setFooterVisible] = useState(false),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState(""),
    [intent, setIntent] = useState(""),
    [choice, setChoice] = useState("");
  const answerRef = useRef<HTMLParagraphElement>(null);
  const website = useWebsiteLanguage();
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
  function close() {
    window.speechSynthesis?.cancel();
    setOpen(false);
  }
  function go(action: string) {
    setIntent(action);
    setChoice("");
    if (action === "Find a hospital" || action === "Help someone else") {
      const draft = loadDraft();
      const next =
        action === "Help someone else"
          ? { ...draft, remote: true, who: "" }
          : draft;
      if (!saveDraft(next)) {
        setAnswer(storageError);
        return;
      }
      close();
      location.assign(next.remote ? "/caregiver/" : "/emergency/");
    }
  }
  function apply() {
    const draft = loadDraft();
    const next = {
      ...draft,
      ...(intent === "Ask about beds"
        ? { bed: choice }
        : intent === "Find a specialist"
          ? { specialty: choice }
          : { coverage: choice, coverageCategory }),
    };
    if (!saveDraft(next)) {
      setAnswer(storageError);
      return;
    }
    close();
    location.assign(next.remote ? "/caregiver/" : "/emergency/");
  }
  function respond() {
    const q = question.trim();
    if (!q) return;
    setAnswer(
      /insurance|card|cashless|scheme|बीमा|বীমা/i.test(q)
        ? "Choose your plan in Hospital preferences. Ask the hospital whether it accepts that plan and offers cashless treatment."
        : /bed|doctor|available/i.test(q)
          ? "Search near the patient and call a listed hospital to check availability. SETU cannot reserve a bed."
          : /account|sign|download/i.test(q)
            ? "You can search without an account or app download. An account lets you save enquiries and family preferences."
            : /112|108|emergency|ambulance/i.test(q)
              ? "SETU cannot send an ambulance. For emergency help, call 112 or 108 where available."
              : "I can help you use SETU to find hospitals, choose care preferences or organise health cards. For medical advice, speak to a clinician.",
    );
  }
  return (
    <>
      {!footerVisible && !open && (
        <AskTrigger className="ask-floating">
          <span>Ask SETU</span>
        </AskTrigger>
      )}
      {open && (
        <Dialog title="Ask SETU" close={close} closeLabel="Close chat">
          <div className="ask-panel stack">
            <div className="ask-toolbar">
              <LanguagePicker label="Language" />
              <button type="button" className="text-link" onClick={close}>
                <Minus size={18} aria-hidden="true" />
                Minimise chat
              </button>
            </div>
            <p>What would you like help with?</p>
            <div className="ask-actions">
              {actions.map((action) =>
                action === "Add insurance details" ? (
                  <Link
                    key={action}
                    className="btn outline-btn"
                    href="/wallet/upload/?from=chat"
                    onClick={() => {
                      try {
                        sessionStorage.setItem(
                          "setu.ask.route",
                          location.pathname,
                        );
                      } catch {}
                      close();
                    }}
                  >
                    {action}
                  </Link>
                ) : (
                  <button
                    type="button"
                    key={action}
                    className="btn outline-btn"
                    onClick={() => go(action)}
                  >
                    {action}
                  </button>
                ),
              )}
            </div>
            {intent === "Ask about beds" && (
              <ChoiceGroup
                label="Which ward, if known?"
                options={wards}
                value={choice ? [choice] : []}
                onChange={(values) => setChoice(values[0] || "")}
              />
            )}
            {intent === "Find a specialist" && (
              <SpecialtyPicker value={choice} onChange={setChoice} />
            )}
            {intent === "Check a health card" && (
              <>
                <CoveragePicker
                  value={choice}
                  onChange={setChoice}
                  category={coverageCategory}
                  onCategoryChange={setCoverageCategory}
                  saved={[]}
                />
                <p className="hint">
                  The hospital must confirm plan acceptance and any cashless
                  approval.
                </p>
              </>
            )}
            {[
              "Ask about beds",
              "Find a specialist",
              "Check a health card",
            ].includes(intent) && (
              <button type="button" className="btn" onClick={apply}>
                Continue search
              </button>
            )}
            {answer && (
              <div className="chat-answer" role="status">
                <p ref={answerRef}>{answer}</p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    if ("speechSynthesis" in window) {
                      speechSynthesis.cancel();
                      const spoken = new SpeechSynthesisUtterance(
                        answerRef.current?.innerText || answer,
                      );
                      spoken.lang =
                        website.language === "en" ? "en-IN" : website.language;
                      speechSynthesis.speak(spoken);
                    }
                  }}
                >
                  <Volume2 size={18} aria-hidden="true" />
                  Read aloud
                </button>
              </div>
            )}
            <form
              className="stack chat-composer"
              onSubmit={(e) => {
                e.preventDefault();
                respond();
              }}
            >
              <label className="field">
                <span>Type your question</span>
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Type your question"
                  maxLength={1000}
                />
              </label>
              <div className="chat-send">
                <DictateButton
                  label="Speak your question"
                  onText={setQuestion}
                />
                <button className="btn">Send</button>
              </div>
            </form>
          </div>
        </Dialog>
      )}
    </>
  );
}
