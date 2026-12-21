"use client";
import { useEffect, useRef, useState } from "react";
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
}: {
  onText: (value: string) => void;
}) {
  const current = useRef<Recognition | null>(null),
    [message, set] = useState("");
  useEffect(() => () => current.current?.abort(), []);
  function start() {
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
    current.current?.abort();
    const r = new Constructor();
    current.current = r;
    r.lang = "en-IN";
    r.interimResults = false;
    r.onresult = (e) => {
      onText(e.results[0][0].transcript);
      set("Please review and edit the transcribed text.");
    };
    r.onerror = (e) =>
      set(
        e.error === "not-allowed"
          ? "Microphone access was denied. You can type instead."
          : "Speech could not be transcribed. You can type instead.",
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
    <div>
      <button type="button" className="text-link" onClick={start}>
        Speak your answer
      </button>
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
