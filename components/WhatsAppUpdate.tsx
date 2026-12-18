"use client";
import { useRef, useState } from "react";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import {
  notification,
  type Audience,
  type Delivery,
  type Language,
} from "@/lib/whatsapp.mts";
import { startExample, nextExample } from "@/lib/whatsapp-rehearsal.mts";
import { Dialog } from "./Site";
import WhatsAppIcon from "./WhatsAppIcon";
import "./whatsapp-update.css";

const stages = {
  submitted: "Submitted · Waiting for a receipt",
  sent: "Sent · Delivery unconfirmed",
  delivered: "Delivered · Read receipt pending",
  read: "Read · Test complete",
  failed: "Failed · Invalid test recipient",
  unknown: "Unconfirmed · No automatic retry",
};
const nextLabel = {
  submitted: "Test sent receipt",
  sent: "Test delivery receipt",
  delivered: "Test read receipt",
};

function DeliveryTest({
  audience,
  language,
}: {
  audience: Audience;
  language: Language;
}) {
  const [optedIn, consent] = useState(false);
  const [result, setResult] = useState<Delivery | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const checkbox = useRef<HTMLInputElement>(null);
  const step = result?.state;
  const pending =
    step === "submitted" || step === "sent" || step === "delivered";
  function advance() {
    if (!result) setResult(startExample(audience, language, optedIn));
    else if (pending) setResult(nextExample(result));
    else {
      consent(false);
      setResult(null);
      requestAnimationFrame(() => checkbox.current?.focus());
    }
  }
  return (
    <div className="wa-test">
      <h3>Test automatic delivery</h3>
      <p>Offline simulation. No message is sent.</p>
      {!result && (
        <label className="wa-opt">
          <input
            ref={checkbox}
            type="checkbox"
            checked={optedIn}
            onChange={(e) => consent(e.target.checked)}
          />
          Assume the {audience} opted in
        </label>
      )}
      <div role="status" aria-atomic="true">
        {step && (
          <strong className={step === "failed" ? "wa-error" : ""}>
            Test · {stages[step]}
          </strong>
        )}
      </div>
      <div className="wa-actions">
        <button
          type="button"
          className="btn outline-btn"
          ref={primary}
          disabled={!result && !optedIn}
          onClick={advance}
        >
          {!step ? (
            "Simulate submission"
          ) : pending ? (
            nextLabel[step]
          ) : (
            <>
              Reset test <RotateCcw size={16} aria-hidden="true" />
            </>
          )}
        </button>
        {result && (step === "submitted" || step === "sent") && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setResult(nextExample(result, true));
              primary.current?.focus();
            }}
          >
            Simulate failure
          </button>
        )}
      </div>
    </div>
  );
}

function Preview({ initialLanguage }: { initialLanguage: Language }) {
  const [audience, choose] = useState<Audience>("reporter");
  const [language, setLanguage] = useState(initialLanguage);
  const message = notification(audience, language);
  return (
    <div className="wa-preview">
      <div className="wa-options">
        <label>
          Message for
          <select
            value={audience}
            onChange={(e) =>
              choose(e.target.value === "recipient" ? "recipient" : "reporter")
            }
          >
            <option value="reporter">Reporter</option>
            <option value="recipient">Other recipient</option>
          </select>
        </label>
        <label>
          Language
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value === "hi" ? "hi" : "en")}
          >
            <option value="en">English</option>
            <option value="hi" lang="hi">
              हिन्दी
            </option>
          </select>
        </label>
      </div>
      <div className="wa-message" aria-live="polite">
        <p lang={language}>{message.text}</p>
      </div>
      <p>
        Only this sample text opens in WhatsApp. Choose your own chat and tap
        Send there to try it.
      </p>
      <a
        className="btn"
        href={message.draft}
        rel="noopener noreferrer"
        target="_blank"
      >
        <WhatsAppIcon /> Open WhatsApp draft{" "}
        <ArrowUpRight size={18} aria-hidden="true" />
      </a>
      <DeliveryTest
        key={audience + language}
        audience={audience}
        language={language}
      />
    </div>
  );
}

export default function WhatsAppUpdate({
  language,
  initiallyOpen = false,
}: {
  language?: string;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <>
      <button
        type="button"
        className="btn outline-btn wa-start"
        onClick={() => setOpen(true)}
      >
        <WhatsAppIcon /> Try WhatsApp update
      </button>
      {open && (
        <Dialog title="WhatsApp demo" close={() => setOpen(false)}>
          <Preview initialLanguage={language === "Hindi" ? "hi" : "en"} />
        </Dialog>
      )}
    </>
  );
}
