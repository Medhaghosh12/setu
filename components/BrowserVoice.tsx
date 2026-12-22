"use client";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff } from "lucide-react";
import { browserRequest, type BrowserStart } from "@/lib/browser-voice";
import type { Preferences } from "@/lib/enquiries";
import { transcriptLine, type VoiceLine } from "@/lib/voice-transcript";
import { voiceFailureMessage } from "@/lib/voice-connection";
import "./browser-voice.css";
type Props = {
  enquiry: string;
  name: string;
  hospitalType?: string | null;
  phone?: string;
  address?: string;
  autoStart?: boolean;
  onAuthorised?: () => void;
  preferences: Preferences;
  reload: () => Promise<void>;
  next?: () => void;
  finish?: () => void;
};
function Session({
  enquiry,
  name,
  hospitalType,
  phone,
  address,
  autoStart = false,
  onAuthorised,
  preferences,
  reload,
  next,
  finish,
}: Props) {
  const [transcript, setTranscript] = useState<VoiceLine[]>([]);
  const [agentHasReplied, setAgentHasReplied] = useState(false);
  const [consent, setConsent] = useState(autoStart);
  const [questions, showQuestions] = useState(false);
  const agentReplied = useRef(false),
    failed = useRef(false);
  const transcriptView = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const view = transcriptView.current;
    if (view) view.scrollTop = view.scrollHeight;
  }, [transcript]);
  const [phase, setPhase] = useState("ready"),
    [error, setError] = useState(""),
    [muted, setMuted] = useState(false),
    [volume, setVolume] = useState(0.8);
  const session = useRef<BrowserStart | null>(null),
    mounted = useRef(true),
    busy = useRef(false);
  const endOnce = useRef(false);
  const cancelled = useRef(false);
  async function ended() {
    const id = session.current?.id;
    if (!id || endOnce.current) return;
    endOnce.current = true;
    if (id)
      try {
        await browserRequest("ended", id);
      } catch {
        if (mounted.current && !failed.current)
          setError("Conversation ended. Refresh status to check processing.");
      }
    if (mounted.current) {
      setPhase(failed.current ? "failed" : "ended");
      try {
        await reload();
      } catch {
        if (!failed.current)
          setError(
            "The conversation ended. Refresh the comparison to check its results.",
          );
      }
    }
  }
  const conversation = useConversation({
    micMuted: muted,
    volume,
    onMessage: (message) => {
      if (!mounted.current) return;
      if (
        (message.source === "ai" || message.role === "agent") &&
        message.message?.trim()
      ) {
        agentReplied.current = true;
        setAgentHasReplied(true);
      }
      if (mounted.current)
        setTranscript((lines) => transcriptLine(lines, message));
    },
    onConnect: ({ conversationId }) => {
      if (!mounted.current || cancelled.current) {
        conversation.endSession();
        void ended();
        return;
      }
      if (conversationId !== session.current?.conversationId) {
        conversation.endSession();
        setError("The conversation did not match this hospital.");
        return;
      }
      setPhase("connected");
      void browserRequest("connected", session.current.id).catch(() => {
        if (!failed.current) setError("Connected. Status update delayed.");
      });
    },
    onDisconnect: (details) => {
      const failure =
        !cancelled.current &&
        voiceFailureMessage(details, agentReplied.current);
      if (failure) {
        failed.current = true;
        setError(failure);
        setPhase("failed");
      }
      void ended();
    },
    onError: (message) => {
      failed.current = true;
      setError(
        voiceFailureMessage(
          { reason: "error", message },
          agentReplied.current,
        )!,
      );
      setPhase("failed");
      conversation.endSession();
      void ended();
    },
  });
  const stop = useRef(conversation.endSession);
  stop.current = conversation.endSession;
  const ending = useRef(ended);
  ending.current = ended;
  useEffect(() => {
    mounted.current = true;
    cancelled.current = false;
    const unload = () => {
      stop.current();
    };
    window.addEventListener("pagehide", unload);
    return () => {
      mounted.current = false;
      cancelled.current = true;
      window.removeEventListener("pagehide", unload);
      stop.current();
      void ending.current();
    };
  }, []);
  async function start() {
    if (!consent || busy.current || session.current) return;
    cancelled.current = false;
    onAuthorised?.();
    busy.current = true;
    setPhase("permission");
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      if (!mounted.current || cancelled.current) return;
      setPhase("connecting");
      const data = await browserRequest<BrowserStart>(
        "start",
        enquiry,
        "browser-roleplay",
      );
      session.current = data;
      if (!mounted.current || cancelled.current) {
        await ended();
        return;
      }
      await conversation.startSession({
        conversationToken: data.token,
        connectionType: "webrtc",
        dynamicVariables: data.variables,
        overrides: { agent: { language: data.language } },
      });
      data.token = "";
    } catch (e) {
      if (session.current) failed.current = true;
      stop.current();
      if (session.current) void ended();
      if (!mounted.current) return;
      setError(
        (e as Error).name === "NotAllowedError"
          ? "Microphone access was denied. Allow the microphone in your browser, then try again."
          : session.current
            ? voiceFailureMessage(
                { reason: "error", message: (e as Error).message },
                agentReplied.current,
              )!
            : (e as Error).message,
      );
      setPhase(session.current ? "failed" : "ready");
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    if (autoStart) void start();
  }, []);
  const active = phase === "connected";
  return (
    <div className="browser-voice stack">
      <div className="call-identity">
        <span className="call-avatar">
          <Mic aria-hidden="true" />
        </span>
        <div>
          <h3 translate="no">{name}</h3>
          {phone && <p translate="no">{phone}</p>}
          {address && <small translate="no">{address}</small>}
        </div>
      </div>
      <p className="hint">Browser audio · No telephone call is placed</p>
      {phase === "ready" && (
        <details>
          <summary>Enquiry details</summary>
          <dl className="practice-case">
            <div>
              <dt>Reported situation</dt>
              <dd>
                {(preferences.emergencies?.length
                  ? preferences.emergencies
                  : [preferences.context]
                )
                  .filter(Boolean)
                  .join(", ") || "Not specified"}
                {preferences.emergencyDetail
                  ? ": " + preferences.emergencyDetail
                  : ""}
              </dd>
            </div>
            <div>
              <dt>Hospital type</dt>
              <dd>{hospitalType || "Not verified"}</dd>
            </div>
            <div>
              <dt>Bed and support</dt>
              <dd>
                {[
                  preferences.bed,
                  ...(preferences.support || []),
                  preferences.support?.includes("Blood availability")
                    ? preferences.bloodGroup
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || "Not specified"}
              </dd>
            </div>
            <div>
              <dt>Deposit preference</dt>
              <dd>
                {hospitalType === "Government"
                  ? "Not asked for government hospitals"
                  : preferences.budget === "unlimited"
                    ? "No limit"
                    : preferences.budget
                      ? "₹" + Number(preferences.budget).toLocaleString("en-IN")
                      : "Not specified"}
              </dd>
            </div>
          </dl>
        </details>
      )}
      <div
        className={"voice-indicator " + (active ? "active" : "")}
        role="status"
        aria-live="polite"
      >
        <Mic aria-hidden="true" />
        {phase === "ready"
          ? "Ready to connect"
          : phase === "permission"
            ? "Allow microphone access"
            : phase === "connecting"
              ? "Connecting…"
              : phase === "failed"
                ? "Connection failed"
                : phase === "ended"
                  ? "Conversation ended. Processing responses…"
                  : !agentHasReplied
                    ? "Waiting for the agent…"
                    : conversation.isSpeaking
                      ? "SETU is speaking"
                      : muted
                        ? "Microphone muted"
                        : "Listening to you"}
      </div>
      {phase !== "ready" && (
        <section
          className="voice-transcript"
          aria-labelledby="voice-transcript-title"
        >
          <h3 id="voice-transcript-title">Live conversation</h3>
          <div
            ref={transcriptView}
            translate="no"
            className="voice-transcript-log"
            role="log"
            aria-label="Live conversation transcript"
            aria-live="polite"
            aria-relevant="additions text"
          >
            {transcript.length ? (
              transcript.map((line) => (
                <p
                  key={line.id}
                  className={
                    line.speaker === "SETU" ? "agent-line" : "receptionist-line"
                  }
                >
                  <strong>{line.speaker === "SETU" ? "SETU" : "You"}</strong>
                  <span>{line.text}</span>
                </p>
              ))
            ) : (
              <p className="hint">
                The agent’s questions and your transcribed replies will appear
                here.
              </p>
            )}
          </div>
          <p className="hint">
            Live transcription · Responses are saved after analysis. Audio
            recording is off.
          </p>
        </section>
      )}
      {(phase === "ended" || phase === "failed") && (
        <div className="voice-controls">
          {!next && finish && (
            <button className="btn" onClick={finish}>
              View comparison →
            </button>
          )}
          {next && (
            <button className="btn" onClick={next}>
              Next hospital →
            </button>
          )}
          <button
            className="btn outline-btn"
            onClick={() =>
              void reload().catch(() =>
                setError("Could not refresh results. Try again."),
              )
            }
          >
            Refresh comparison
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {phase === "ready" && (
        <div className="stack">
          <button
            type="button"
            className="text-link"
            onClick={() => showQuestions(!questions)}
            aria-expanded={questions}
          >
            View questions
          </button>
          {questions && (
            <ul className="questions">
              <li>Is this the correct hospital branch?</li>
              <li>
                Can your team assess the reported situation:{" "}
                {(preferences.emergencies || [preferences.context])
                  .filter(Boolean)
                  .join(", ") || "emergency care"}
                ?
              </li>
              {preferences.specialty && (
                <li>Is {preferences.specialty} available now?</li>
              )}
              <li>Is {preferences.bed || "a suitable bed"} available now?</li>
              {preferences.support?.map((item) => (
                <li key={item}>
                  Is {item.toLowerCase()} available
                  {item === "Blood availability" && preferences.bloodGroup
                    ? " for reported group " + preferences.bloodGroup
                    : ""}
                  ?
                </li>
              ))}
              {preferences.coverage && (
                <li>
                  Does this branch accept {preferences.coverage} for cashless
                  treatment?
                </li>
              )}
              <li>
                For a non-government hospital, what deposit and estimated costs
                apply?
              </li>
              <li>Which desk and documents are needed?</li>
            </ul>
          )}
          <label className="choice-card">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              Allow microphone audio to be processed by ElevenLabs and save the
              responses for these hospital enquiries.
            </span>
          </label>
          <button
            className="btn voice-connect"
            disabled={!consent}
            onClick={() => void start()}
          >
            <Mic size={20} aria-hidden="true" /> Start conversation
          </button>
        </div>
      )}
      {(phase === "failed" || phase === "ended") && (
        <button
          type="button"
          className="btn outline-btn"
          onClick={() => {
            session.current = null;
            endOnce.current = false;
            agentReplied.current = false;
            failed.current = false;
            cancelled.current = false;
            setAgentHasReplied(false);
            setTranscript([]);
            setError("");
            setPhase("ready");
          }}
        >
          Try again
        </button>
      )}
      {phase !== "ready" && phase !== "ended" && phase !== "failed" && (
        <div className="voice-controls">
          <button
            className="btn outline-btn"
            disabled={!active}
            aria-pressed={muted}
            onClick={() => setMuted(!muted)}
          >
            {muted ? <MicOff size={18} /> : <Mic size={18} />}{" "}
            {muted ? "Unmute" : "Mute"}
          </button>
          <button
            className="btn"
            onClick={() => {
              cancelled.current = true;
              setPhase("ended");
              stop.current();
              void ended();
            }}
          >
            <PhoneOff size={18} />
            End conversation
          </button>
        </div>
      )}
      {active && (
        <label className="field">
          <span>Speaker volume</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
      )}
      {phase === "ended" && (
        <button className="text-link" onClick={() => void reload()}>
          Refresh comparison
        </button>
      )}
      <p className="hint">
        One hospital at a time · Up to 3 minutes · No phone call is placed
      </p>
    </div>
  );
}
export default function BrowserVoice(props: Props) {
  return (
    <ConversationProvider>
      <Session {...props} />
    </ConversationProvider>
  );
}
