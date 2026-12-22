"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import LanguagePicker from "./LanguagePicker";
import { type LanguageCode, languageName } from "@/lib/languages";
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult:
    ((e: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};
export default function DictateButton({
  onText,
  label = "Speak your answer",
}: {
  onText: (value: string) => void;
  label?: string;
}) {
  const current = useRef<Recognition | null>(null),
    [message, set] = useState("");
  const [speechLanguage, chooseLanguage] = useState<LanguageCode>("en");
  useEffect(() => {
    try {
      const code = localStorage.getItem("setu.speech.language");
      if (["en", "hi", "bn", "kn", "ta"].includes(code || ""))
        chooseLanguage(code as LanguageCode);
    } catch {}
  }, []);
  useEffect(() => () => current.current?.abort(), []);
  function start() {
    if (current.current) {
      current.current.abort();
      current.current = null;
      set("Review what you said");
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Constructor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Constructor) {
      set(
        "Speech input is unavailable in this browser. You can type your answer.",
      );
      return;
    }
    const r = new Constructor();
    current.current = r;
    r.lang = speechLanguage + "-IN";
    r.interimResults = false;
    r.onresult = (e) => {
      onText(e.results[0][0].transcript);
      set("Please review and edit the transcribed text.");
    };
    r.onerror = (e) =>
      set(
        e.error === "not-allowed"
          ? "Microphone access is off. You can type instead."
          : "We couldn’t hear you. Try again or type your answer.",
      );
    r.onend = () => {
      if (current.current === r) current.current = null;
      set((message) =>
        message === "Listening…"
          ? "No speech received. Try again or type your answer."
          : message,
      );
    };
    set("Listening…");
    try {
      r.start();
    } catch {
      current.current = null;
      set("Speech input could not start. You can type instead.");
    }
  }
  return (
    <div className="dictation-tools">
      <button
        type="button"
        className="text-link dictate"
        aria-label={message === "Listening…" ? "Stop listening" : label}
        onClick={start}
      >
        {message === "Listening…" ? (
          <MicOff size={18} aria-hidden="true" />
        ) : (
          <Mic size={18} aria-hidden="true" />
        )}
        {message === "Listening…" ? "Stop listening" : label}
      </button>
      <LanguagePicker
        channel="voice"
        value={speechLanguage}
        label={"Speech: " + languageName(speechLanguage)}
        onChange={(code) => {
          current.current?.abort();
          chooseLanguage(code);
          try {
            localStorage.setItem("setu.speech.language", code);
          } catch {}
        }}
      />
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
