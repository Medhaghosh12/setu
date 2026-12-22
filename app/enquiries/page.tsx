"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { rankedMatches, requirementMatches } from "@/lib/comparison";
import { readProximity } from "@/lib/proximity-cache";
import { followingEnquiry } from "@/lib/enquiry-sequence";
import dynamic from "next/dynamic";
import {
  browserRequest,
  browserStates,
  browserStatusMessages,
} from "@/lib/browser-voice";
import { Star, UsersRound, AudioLines, Plus } from "lucide-react";
import { Intro, Field } from "@/components/Ui";
import { Dialog } from "@/components/Site";

import WhatsAppIcon from "@/components/WhatsAppIcon";
import { useIdentity, signOut } from "@/components/Identity";
import { api } from "@/lib/enquiry-client";
import { practiceCase } from "@/lib/voice/exotel.mts";
import {
  fields,
  states,
  type Account,
  type Saved,
  type Listing,
  type Item,
  type VoiceCheck,
} from "@/lib/enquiries";
import "./enquiries.css";
const BrowserVoice = dynamic(() => import("@/components/BrowserVoice"), {
  ssr: false,
  loading: () => <p role="status">Loading voice controls…</p>,
});
const stamp = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }) + " IST";
const inFlight = (row: Item) =>
  ["reserved", "submitted", "connected"].includes(row.state);
// Insights may arrive after session_end. A missing report never counts as a reply.
const waitingForReport = (row: Item) =>
  row.state === "ended" &&
  !row.answers &&
  !!row.updated &&
  Date.now() - Date.parse(row.updated) < 120000;

function Comparison({
  search,
  allowed,
  enabled,
  browserEnabled,
  browserStatus,
  reload,
}: {
  search: Saved;
  allowed: boolean;
  enabled: boolean;
  browserEnabled?: boolean;
  browserStatus?: Account["browserStatus"];
  reload: () => Promise<void>;
}) {
  const [names, setNames] = useState<Record<string, Listing | null>>({});
  const [target, select] = useState<Item>();
  const [sending, setSending] = useState(false);
  const [savingStar, setSavingStar] = useState(false);
  async function star(item: Item) {
    setSavingStar(true);
    try {
      await api({
        action: "favourite",
        id: item.id,
        selected: !item.favourite,
      });
      await reload();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setSavingStar(false);
    }
  }
  const [warning, warn] = useState("");
  const [shareMessage, setShareMessage] = useState<string>();
  const [browserTarget, chooseBrowser] = useState<Item>();
  const openedVoice = useRef(false);
  const [sequence, setSequence] = useState(false),
    [sequenceConsent, authoriseSequence] = useState(false);
  const [poolOpen, showPool] = useState(false),
    [adding, setAdding] = useState(false),
    [pendingAdded, setPendingAdded] = useState("");
  const proximity = readProximity(search.id);
  function listingFor(h: Item) {
    const cached = proximity?.rows.find((row) => row.id === h.facilityId);
    const listing = { ...cached, ...names[h.id] };
    if (!listing.maps && listing.address)
      listing.maps =
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(
          (listing.name || h.name || "") + ", " + listing.address,
        );
    return listing;
  }
  function resolvedName(h: Item) {
    return h.name || listingFor(h).name;
  }
  function stopSequence(goToComparison = false) {
    setSequence(false);
    chooseBrowser(undefined);
    if (!goToComparison) {
      const enquiry = browserTarget?.id;
      requestAnimationFrame(() => {
        for (const button of document.querySelectorAll<HTMLButtonElement>(
          "[data-voice-enquiry]",
        )) {
          if (button.dataset.voiceEnquiry !== enquiry) continue;
          const card = button.closest(".mobile-hospital");
          if (card?.getClientRects().length) {
            const details = button.closest("details");
            if (details) details.open = true;
          }
          if (button.getClientRects().length) {
            button.focus({ preventScroll: true });
            break;
          }
        }
      });
      return;
    }
    requestAnimationFrame(() => {
      const comparison = document.getElementById("comparison");
      comparison?.focus({ preventScroll: true });
      comparison?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  function advance(from: string) {
    const next = search.items.find(
      (h) => h.id !== from && !h.browser && resolvedName(h),
    );
    if (next) chooseBrowser(next);
    else stopSequence(true);
  }
  useEffect(() => {
    if (!sequence || !browserTarget) return;
    const step = followingEnquiry(search.items, browserTarget.id);
    if (step.status === "complete") stopSequence(true);
    else if (step.status === "next") {
      const next = search.items.find((item) => item.id === step.id);
      if (next && resolvedName(next)) chooseBrowser(next);
    }
  }, [search.items, sequence, browserTarget?.id, names]);
  useEffect(() => {
    if (!pendingAdded) return;
    const next = search.items.find((h) => h.id === pendingAdded);
    if (next && resolvedName(next)) {
      setPendingAdded("");
      setSequence(true);
      chooseBrowser(next);
    }
  }, [pendingAdded, search.items, names]);
  async function addCandidate(facility: string) {
    if (adding) return;
    setAdding(true);
    warn("");
    try {
      const added = await api<{ id: string }>({
        action: "addHospital",
        id: search.id,
        facility,
      });
      showPool(false);
      setPendingAdded(added.id);
      await reload();
    } catch (error) {
      warn((error as Error).message);
    } finally {
      setAdding(false);
    }
  }
  useEffect(() => {
    if (
      openedVoice.current ||
      !browserEnabled ||
      new URLSearchParams(location.search).get("voice") !== "1"
    )
      return;
    const first = search.items.find((h) => !h.browser && resolvedName(h));
    if (first) {
      openedVoice.current = true;
      setSequence(true);
      chooseBrowser(first);
    }
  }, [browserEnabled, search.items, names]);
  const checks = useRef(
    new Map<string, { first: number; last: number; count: number }>(),
  );
  useEffect(() => {
    if (!browserEnabled) return;
    let alive = true;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      const pending = search.items.find((item) => {
        const s = item.browser;
        if (
          !s ||
          s.stale ||
          !["processing", "connected", "reserved"].includes(s.state)
        )
          return false;
        const seen = checks.current.get(s.id) || {
          first: now,
          last: 0,
          count: 0,
        };
        checks.current.set(s.id, seen);
        return (
          seen.count < 8 && now - seen.first < 120000 && now - seen.last > 15000
        );
      })?.browser;
      if (!pending) return;
      const seen = checks.current.get(pending.id)!;
      seen.last = now;
      seen.count++;
      void browserRequest("reconcile", pending.id)
        .then(() => {
          if (alive) return reload();
        })
        .catch(() => {});
    }, 5000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [search.items, browserEnabled, reload]);
  const p = search.preferences;
  const ranks = rankedMatches(search.items, p);
  const leading = search.items.find(
    (h) => ranks.get(h.id)?.rank === 1 && !ranks.get(h.id)?.tied,
  )?.id;
  const busy = search.items.some(inFlight);
  const voiceBusy = search.items.some(
    (h) =>
      h.browser &&
      !h.browser.stale &&
      ["reserved", "connected"].includes(h.browser.state),
  );
  const nextHospital = search.items.find((h) => !h.browser && resolvedName(h));
  const completed = search.items.filter(
    (h) => h.browser?.state === "done",
  ).length;
  const expired = Date.now() - Date.parse(search.created) > 3600000;
  const name = (h: Item) => resolvedName(h) || "Listing " + h.position;
  const preview =
    target &&
    practiceCase({
      facility: { name: target.name || names[target.id]?.name || "" },
      language: p.language,
      request: p,
    })?.response.data;
  const canDial = allowed && enabled && !expired && !busy;
  const browserNotice = browserEnabled
    ? browserStatusMessages.ready
    : browserStatusMessages[browserStatus || "configuration"];
  useEffect(() => {
    let active = true;
    void api<Record<string, Listing | null>>({ action: "names", id: search.id })
      .then((data) => {
        if (!active) return;
        setNames(data);
        if (
          search.items.some((row) => !data[row.id]?.name && !resolvedName(row))
        )
          warn(
            "Some listing names are unavailable. Calls for those listings are disabled.",
          );
      })
      .catch(() => {
        if (active)
          warn(
            "Google Maps didn’t return listing names. Refresh to try again.",
          );
      });
    return () => {
      active = false;
    };
  }, [search.id, search.source, search.items.map((h) => h.id).join(",")]);
  async function call() {
    if (!target || !preview || sending || !canDial) return;
    setSending(true);
    warn("");
    try {
      await api({ action: "call", id: target.id, confirm: "demo-recipient" });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      select(undefined);
      await reload();
      setSending(false);
    }
  }
  const labels = { ...fields, bed: p.bed ? p.bed + " now" : fields.bed };
  const requestedFields = (
    Object.keys(labels) as (keyof typeof fields)[]
  ).filter(
    (k) =>
      !(
        (!p.coverage ||
          ["No health insurance", "Not sure"].includes(p.coverage)) &&
        ["scheme", "cashless", "approval", "cashless_deposit"].includes(k)
      ) &&
      !(k === "ventilator" && !p.support?.includes("Ventilator support")) &&
      !(k === "oxygen" && !p.support?.includes("Oxygen support")) &&
      !(k === "blood" && !p.support?.includes("Blood availability")) &&
      !(
        search.items.every((h) => h.hospitalType === "Government") &&
        ["deposit", "estimated_cost", "cashless_deposit"].includes(k)
      ),
  );
  function hospitalHeader(h: Item) {
    return (
      <>
        {" "}
        <span className="sheet-index">
          0{h.position}
          <button
            className="star-toggle"
            aria-label={"Favourite " + name(h)}
            aria-pressed={!!h.favourite}
            disabled={savingStar}
            onClick={() => void star(h)}
          >
            <Star size={19} fill={h.favourite ? "currentColor" : "none"} />
          </button>
        </span>
        <span translate="no">{name(h)}</span>
        {ranks.has(h.id) && (
          <span className="match-badge">
            {ranks.get(h.id)!.tied ? "Joint " : ""}
            {ranks.get(h.id)!.rank === 1
              ? "Best match"
              : ranks.get(h.id)!.rank === 2
                ? "2nd best match"
                : "Match #" + ranks.get(h.id)!.rank}
          </span>
        )}
        <p className="hospital-location" translate="no">
          {listingFor(h).address || "Location unavailable"}
        </p>
        <div className="hospital-actions">
          {listingFor(h).phone ? (
            <a
              href={"tel:" + listingFor(h).phone!.replace(/[^+\d]/g, "")}
              aria-label={"Call " + name(h)}
            >
              {listingFor(h).phone}
            </a>
          ) : (
            <small>Phone unavailable</small>
          )}
          {listingFor(h).maps && (
            <a
              href={listingFor(h).maps!}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={"Map for " + name(h)}
            >
              Open map ↗
            </a>
          )}
        </div>
        {names[h.id]?.attribution?.map((a) => (
          <small key={a}>{a}</small>
        ))}
      </>
    );
  }
  function sessionControls(h: Item) {
    return (
      <>
        {" "}
        <strong>
          {h.browser ? browserStates[h.browser.state] : states[h.state]}
        </strong>
        {h.browser && (
          <small>Browser enquiry · {stamp(h.browser.updated)}</small>
        )}
        {h.browser?.state === "done" &&
          !Object.keys(h.browser.answers || {}).length && (
            <small>No usable answers received</small>
          )}
        {h.browser && !["done", "failed"].includes(h.browser.state) && (
          <button
            className="text-link"
            onClick={() =>
              void browserRequest("reconcile", h.browser!.id)
                .then(reload)
                .catch((e) => warn(e.message))
            }
          >
            Check voice result
          </button>
        )}
        <button
          className="btn browser-start"
          data-voice-enquiry={h.id}
          disabled={!browserEnabled || busy || !resolvedName(h)}
          aria-describedby="browser-voice-status"
          title={
            !browserEnabled
              ? browserNotice
              : busy
                ? "Wait for the active enquiry to finish."
                : !resolvedName(h)
                  ? "Waiting for the hospital name to load."
                  : "Speak with SETU as this hospital's admissions receptionist."
          }
          onClick={() => chooseBrowser(h)}
          aria-label={"Open conversation for " + name(h)}
        >
          <span className="voice-start-icon">
            <AudioLines size={21} aria-hidden="true" />
          </span>
          <span className="voice-start-copy">
            <strong>Open conversation</strong>
            <small>No hospital is called</small>
          </span>
          <span aria-hidden="true">→</span>
        </button>
        {h.updated && <small>{stamp(h.updated)}</small>}
        {h.state === "ended" && !h.answers && (
          <small>No verified answers received</small>
        )}
        {h.state === "unsent" && (
          <button
            className="text-link"
            aria-label={
              (canDial ? "Call demo phone for " : "Preview enquiry for ") +
              name(h)
            }
            disabled={sending || !resolvedName(h)}
            onClick={() => select(h)}
          >
            {canDial ? "Call demo phone" : "Preview enquiry"}
          </button>
        )}
      </>
    );
  }
  function answerText(h: Item, k: keyof typeof fields) {
    const answer = h.browser ? h.browser.answers?.[k] : h.answers?.[k];
    if (h.hospitalType === "Government" &&
      ["deposit", "estimated_cost", "cashless_deposit"].includes(k))
      return "Not asked · Government hospital";
    if (k === "deposit" && h.browser?.range)
      return "₹" + h.browser.range.min.toLocaleString("en-IN") +
        "–₹" + h.browser.range.max.toLocaleString("en-IN");
    if (answer === "yes") return "Yes";
    if (answer === "no") return "No";
    if (typeof answer === "number") return "₹" + answer.toLocaleString("en-IN");
    return "Unknown";
  }
  function prepareShare() {
    const sections = [...search.items].sort((a, b) =>
      (ranks.get(a.id)?.rank ?? Infinity) - (ranks.get(b.id)?.rank ?? Infinity)
    ).map((h) => {
      const listing = listingFor(h), score = requirementMatches(h, p);
      const rank = ranks.get(h.id);
      const finished = h.browser ? h.browser.state === "done" : !!h.answers;
      const statements: Partial<Record<keyof typeof fields, [string, string]>> = {
        emergency: ["The branch is accepting emergency patients", "The branch is not accepting emergency patients"],
        capability: ["Immediate assessment is available", "Immediate assessment is not available"],
        bed: ["The requested " + (p.bed || "bed") + " is available now", "The requested " + (p.bed || "bed") + " is not available now"],
        scheme: ["The selected health plan is accepted", "The selected health plan is not accepted"],
        cashless: ["Cashless treatment is possible", "Cashless treatment is not possible"],
        approval: ["Prior approval is required", "Prior approval is not required"],
        cashless_deposit: ["A deposit is still required with cashless treatment", "A deposit is not required with cashless treatment"],
        ventilator: ["Ventilator support is available now", "Ventilator support is not available now"],
        oxygen: ["Oxygen support is available now", "Oxygen support is not available now"],
        blood: ["The requested blood is available", "The requested blood is not available"],
      };
      const sentences: string[] = [], unknown: string[] = [];
      for (const k of requestedFields) {
        const value = finished ? answerText(h, k) : "Unknown";
        if (value.startsWith("Not asked")) continue;
        if (value === "Unknown") { unknown.push(labels[k].toLowerCase()); continue; }
        if (value.startsWith("₹")) {
          sentences.push((k === "deposit" ? "The estimated initial deposit is " : "Estimated treatment costs are ") + value + ".");
        } else {
          const statement = statements[k]?.[value === "Yes" ? 0 : 1];
          if (statement) sentences.push(statement + ".");
        }
      }
      if (unknown.length) sentences.push("Still unconfirmed: " + unknown.join(", ") + ".");
      return [
        "*" + name(h) + "*",
        rank ? (rank.tied ? "Joint " : "") + (rank.rank === 1 ? "Best match" : "Match rank " + rank.rank) : undefined,
        finished ? score.matched + "/" + score.total + " requested criteria matched · " + score.unknown + " unknown" : "Enquiry incomplete — responses unverified",
        score.unavailable ? "A requested care requirement is unavailable" : undefined,
        finished ? "According to the enquiry responses: " + sentences.join(" ") : "This enquiry has not been completed; no availability is confirmed.",
        listing.address,
        listing.phone ? "Phone: " + listing.phone : "Phone: unavailable",
        listing.maps ? "Map: " + listing.maps : "Map: unavailable",
      ].filter(Boolean).join("\n");
    });
    setShareMessage([
      "*SETU hospital comparison*",
      "Search: " + stamp(search.created),
      [p.specialty, p.bed, p.coverage, ...(p.support || [])].filter(Boolean).join(" · "),
      ...sections,
      "Browser enquiry responses are not hospital confirmations. Availability, coverage and costs are unverified. No bed is reserved. Match counts are not a clinical recommendation. Confirm directly with the hospital.",
    ].filter(Boolean).join("\n\n"));
  }
  function answerValue(h: Item, k: keyof typeof fields) {
    const text = answerText(h, k);
    return text === "Unknown" ? <span className="unconfirmed">Unknown</span> : text;
  }

  return (
    <section className="enquiry-sheet stack">
      <div className="eyebrow">
        {stamp(search.created)} · {p.language}
      </div>
      <h2>{p.specialty || "Emergency care"}</h2>
      {(p.patientName || p.patientAge !== undefined) && (
        <p className="hint">
          Patient: {p.patientName || "Name not provided"}
          {p.patientAge !== undefined
            ? " · " + p.patientAge + " completed years"
            : ""}
        </p>
      )}
      <p>
        {[p.context, p.bed, p.coverage].filter(Boolean).join(" · ") ||
          "General enquiry"}
      </p>
      <div className="voice-journey">
        <div>
          <p className="eyebrow">Hospital enquiries</p>
          <h3>Hospital comparison</h3>
          <p>Responses appear as each conversation is analysed.</p>
        </div>
        <strong>
          {completed} of {search.items.length} enquiries analysed
        </strong>
        <button type="button" className="btn outline-btn"
          disabled={!search.items.some((h) => h.browser ? h.browser.state === "done" : !!h.answers)}
          onClick={prepareShare}>
          <WhatsAppIcon size={19} /> Share comparison
        </button>
        {nextHospital && (
          <button
            className="btn"
            disabled={!browserEnabled || busy || voiceBusy}
            onClick={() => {
              setSequence(true);
              chooseBrowser(nextHospital);
            }}
          >
            Continue enquiries
          </button>
        )}
        <button
          type="button"
          className="btn outline-btn add-hospital"
          disabled={
            adding ||
            voiceBusy ||
            pendingAdded !== "" ||
            !search.candidates?.some(
              (candidate) =>
                !search.items.some((h) => h.facilityId === candidate.facility),
            ) ||
            !search.candidateExpires ||
            search.candidateExpires <= Date.now()
          }
          onClick={() => showPool(true)}
        >
          <Plus size={18} aria-hidden="true" /> Add hospital
        </button>
        <p className="hint">
          Match order updates from completed answers. Missing replies stay
          unknown.
        </p>
      </div>
      <p className="demo-note" id="browser-voice-status" role="status">
        {browserNotice}{" "}
        {!browserEnabled && browserStatus === "origin" && (
          <a
            className="text-link"
            href="https://browser-voice--setu-care-demo.netlify.app/enquiries/"
          >
            Open browser voice preview
          </a>
        )}
      </p>
      {allowed && enabled && (
        <p className="hint">
          {expired
            ? "This search has expired for telephone calling. Start a new search to call the demo phone."
            : "Telephone calls go only to the designated demo phone, one at a time. Charges apply."}
        </p>
      )}
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <span role="status">
          {busy
            ? "Checking call status every 5 seconds…"
            : search.items.some(waitingForReport)
              ? "Analysing responses…"
              : search.items.length + " saved listings"}
        </span>
        <button className="text-link" onClick={() => void reload()}>
          Refresh status
        </button>
      </div>
      {warning && (
        <p role="alert" className="error">
          {warning}
        </p>
      )}
      {ranks.size > 0 && (
        <ol className="match-ranking" aria-label="Ranked hospital matches">
          {search.items
            .filter((h) => ranks.has(h.id) && ranks.get(h.id)!.rank <= 2)
            .sort((a, b) => ranks.get(a.id)!.rank - ranks.get(b.id)!.rank)
            .map((h) => (
              <li key={h.id}>
                <span>
                  {ranks.get(h.id)!.tied ? "Joint " : ""}
                  {ranks.get(h.id)!.rank === 1
                    ? "Best match"
                    : "2nd best match"}
                </span>
                <strong translate="no">{name(h)}</strong>
                <small>
                  {requirementMatches(h, p).matched} /{" "}
                  {requirementMatches(h, p).total} requested criteria
                </small>
              </li>
            ))}
        </ol>
      )}
      <div
        className="mobile-comparison"
        aria-label="Hospital enquiry summaries"
      >
        {search.items.map((h, index) => {
          const score = requirementMatches(h, p);
          return (
            <article
              className={
                "mobile-hospital" +
                (leading === h.id ? " mobile-hospital-leading" : "")
              }
              key={h.id}
              aria-label={name(h)}
            >
              <header className="mobile-hospital-heading">
                {hospitalHeader(h)}
              </header>
              <div className="mobile-match-score">
                <strong>
                  {score.matched} / {score.total} matched
                </strong>
                <span>{score.unknown} unknown</span>
                {score.unavailable && (
                  <p>A requested care requirement is unavailable</p>
                )}
              </div>
              <details className="mobile-response-details" open={index === 0}>
                <summary>
                  Enquiry responses{" "}
                  <span>
                    {h.browser
                      ? browserStates[h.browser.state]
                      : states[h.state]}
                  </span>
                </summary>
                <dl>
                  {requestedFields.map((k) => (
                    <div key={k}>
                      <dt>{labels[k]}</dt>
                      <dd>{answerValue(h, k)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mobile-session-controls">
                  {sessionControls(h)}
                </div>
              </details>
            </article>
          );
        })}
      </div>
      <div
        className="sheet-scroll"
        role="region"
        aria-label="Hospital enquiry comparison"
        tabIndex={0}
      >
        <table>
          <caption className="sr-only">
            Browser enquiry responses. No hospital has confirmed availability.
          </caption>
          <thead>
            <tr>
              <th scope="col">Hospital</th>
              {search.items.map((h) => (
                <th key={h.id} scope="col">
                  {hospitalHeader(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Requested criteria matched</th>
              {search.items.map((h) => {
                const score = requirementMatches(h, p);
                return (
                  <td
                    key={h.id}
                    className={leading === h.id ? "match-leader" : undefined}
                  >
                    <strong>
                      {score.matched} / {score.total} matched
                    </strong>
                    <small>{score.unknown} unknown</small>
                    {score.unavailable && (
                      <small>A requested care requirement is unavailable</small>
                    )}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th scope="row">Enquiry session</th>
              {search.items.map((h) => (
                <td key={h.id}>{sessionControls(h)}</td>
              ))}
            </tr>
            {requestedFields.map((k) => (
              <tr key={k}>
                <th scope="row">{labels[k]}</th>
                {search.items.map((h) => {
                  return <td key={h.id}>{answerValue(h, k)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">
        {search.source === "google" ? "Google Maps" : "Saved directory"} ·
        Browser responses are not hospital confirmations. No bed is reserved.
        Coverage, admission and costs are unverified. Match counts use confirmed
        requested care, coverage and deposit-budget answers only. Unknowns earn
        no points. Ranks use completed enquiries; ties share a rank and new
        responses update the order. This is not a clinical recommendation.
      </p>
      {shareMessage !== undefined && (
        <Dialog title="Share comparison on WhatsApp" close={() => setShareMessage(undefined)}>
          <p>Review the summary below. Patient name, age and conversation transcripts are excluded. Choose a recipient and send the message in WhatsApp.</p>
          <label className="field">
            <span>Message preview</span>
            <textarea readOnly value={shareMessage} rows={12} style={{ width: "100%", resize: "vertical" }} />
          </label>
          <a className="btn" href={"https://wa.me/?text=" + encodeURIComponent(shareMessage)} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon size={19} /> Open WhatsApp
          </a>
          <button className="text-link" onClick={() => setShareMessage(undefined)}>Cancel</button>
        </Dialog>
      )}
      {poolOpen && (
        <Dialog
          title="Add a nearby hospital"
          close={() => {
            if (!adding) showPool(false);
          }}
        >
          <p>
            From the same proximity search. Choose a hospital to start another
            enquiry.
          </p>
          <div className="candidate-list stack">
            {search.candidates
              ?.filter(
                (candidate) =>
                  !search.items.some(
                    (h) => h.facilityId === candidate.facility,
                  ),
              )
              .map((candidate) => {
                const cached = proximity?.rows.find(
                  (row) => row.id === candidate.facility,
                );
                return (
                  <button
                    key={candidate.facility}
                    type="button"
                    className="candidate-choice"
                    disabled={adding}
                    onClick={() => void addCandidate(candidate.facility)}
                  >
                    <strong translate="no">
                      {cached?.name ||
                        candidate.name ||
                        "Nearby hospital " + candidate.position}
                    </strong>
                    <span translate="no">
                      {cached?.address ||
                        "Branch details will load on selection"}
                    </span>
                    {cached?.distanceM !== undefined && (
                      <small>
                        {(cached.distanceM / 1000).toFixed(1)} km by road
                        {cached.durationSec !== undefined
                          ? " · " + Math.ceil(cached.durationSec / 60) + " min"
                          : ""}
                      </small>
                    )}
                    <span>{adding ? "Adding…" : "Add and enquire"}</span>
                  </button>
                );
              })}
          </div>
        </Dialog>
      )}
      {browserTarget && (
        <Dialog title="Hospital enquiry" close={() => stopSequence(false)}>
          <BrowserVoice
            key={browserTarget.id}
            enquiry={browserTarget.id}
            name={name(browserTarget)}
            phone={listingFor(browserTarget).phone}
            address={listingFor(browserTarget).address}
            hospitalType={browserTarget.hospitalType}
            preferences={p}
            reload={reload}
            autoStart={sequence && sequenceConsent}
            onAuthorised={() => authoriseSequence(true)}
            finish={() => stopSequence(true)}
            next={
              search.items.some(
                (h) =>
                  h.id !== browserTarget.id && !h.browser && resolvedName(h),
              )
                ? () => advance(browserTarget.id)
                : undefined
            }
          />
        </Dialog>
      )}
      {target && (
        <Dialog
          title={
            canDial && preview ? "Call the demo phone?" : "Enquiry preview"
          }
          close={() => {
            if (!sending) select(undefined);
          }}
        >
          {preview ? (
            <>
              <div className="preview-script">
                <strong>Opening in {p.language}</strong>
                <blockquote lang={p.language === "Hindi" ? "hi" : "en"}>
                  {preview.greeting_message.text}
                </blockquote>
              </div>
              <dl className="practice-case">
                <dt>Enquiry</dt>
                <dd>
                  {preview.session_constants.emergency_context === "NONE"
                    ? "Emergency intake"
                    : p.context}
                </dd>
                {p.specialty && (
                  <>
                    <dt>Specialty</dt>
                    <dd>{p.specialty}</dd>
                  </>
                )}
                <dt>Bed</dt>
                <dd>{p.bed || "Any bed"}</dd>
                <dt>Insurance</dt>
                <dd>{p.coverage || "Skip this question"}</dd>
              </dl>
              {canDial ? (
                <>
                  <p>
                    Exotel will receive this fictional case and make one paid
                    call to the designated test recipient. No hospital will be
                    called.
                  </p>
                  <button className="btn" disabled={sending} onClick={call}>
                    {sending ? "Submitting…" : "Confirm demo call"}
                  </button>
                </>
              ) : (
                <p>Preview only. No call or message will be sent.</p>
              )}
            </>
          ) : (
            <p>
              This listing can’t be used for a voice enquiry. No call was made.
            </p>
          )}
          <button
            className="text-link"
            disabled={sending}
            onClick={() => select(undefined)}
          >
            {canDial && preview ? "Cancel" : "Done"}
          </button>
        </Dialog>
      )}
    </section>
  );
}

const inventory: Record<VoiceCheck["inventory"], string> = {
  unconfigured: "Add Exotel account credentials.",
  denied:
    "Exotel denied the inventory request. Check the account, API region and permissions.",
  unavailable: "Exotel’s number inventory could not be verified.",
  empty: "Exotel returned no ExoPhones.",
  listed: "An ExoPhone is listed. Configure the outgoing number.",
  mismatch: "The outgoing number is missing from the Exotel inventory.",
  matched:
    "The outgoing number matches the Exotel inventory. Confirm outbound access in Exotel.",
};

function VoiceSetup() {
  const [result, setResult] = useState<VoiceCheck>();
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState("");
  async function check() {
    setChecking(true);
    setProblem("");
    setResult(undefined);
    try {
      setResult(await api<VoiceCheck>({ action: "check" }));
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setChecking(false);
    }
  }
  const labels = {
    caller: "Outgoing number",
    agent: "Agent ID",
    flow: "App flow ID",
    recipient: "Demo recipient",
    webhook: "Webhook secret",
    limit: "Daily limit",
  };
  return (
    <section className="voice-setup">
      <h3>Exotel setup</h3>
      <p className="hint">Check server settings without making a call.</p>
      <button className="text-link" disabled={checking} onClick={check}>
        {checking ? "Checking…" : "Check setup"}
      </button>
      <div role="status">
        {problem}
        {result && (
          <>
            <p>
              {result.inventory === "denied" && result.accountStatus === 200
                ? "The account check succeeded. Exotel denied access to the ExoPhone list."
                : result.inventoryStatus === 404 && result.accountStatus === 200
                  ? "Account access verified. Exotel couldn’t return the number inventory. Check the ExoPhones dashboard."
                  : inventory[result.inventory]}
            </p>
            {result.inventoryStatus && result.inventoryStatus >= 400 && (
              <small>
                {result.region} API · Inventory {result.inventoryStatus}
                {result.accountStatus
                  ? " · Account " + result.accountStatus
                  : ""}
              </small>
            )}
            <dl>
              {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
                <div key={key}>
                  <dt>{labels[key]}</dt>
                  <dd>{result[key] ? "Set" : "Check"}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </section>
  );
}

function Access({
  account,
  reload,
}: {
  account: Account;
  reload: () => Promise<void>;
}) {
  const [message, notify] = useState("");
  async function change(id: string, allowed: boolean) {
    notify("");
    try {
      await api({ action: "grant", id, allowed });
      await reload();
      notify(allowed ? "Permission granted." : "Permission removed.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <details className="access">
      <summary>Account &amp; permissions</summary>
      <div className="stack">
        <div>
          <strong>{account.admin ? "Administrator" : "Demo presenter"}</strong>
          <p className="hint">
            All signed-in users can run browser voice demos for their saved
            hospitals.{" "}
            {account.allowed && account.enabled
              ? "Telephone demo calling is also on. Each paid call requires confirmation."
              : "Browser demos use your microphone and speakers."}
          </p>
        </div>
        <span>
          Member ID
          <br />
          <code>{account.id}</code>
        </span>
        {account.admin && (
          <>
            <VoiceSetup />
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void change(
                  String(new FormData(e.currentTarget).get("member")).trim(),
                  true,
                );
              }}
            >
              <Field label="Trusted presenter’s member ID">
                <input required name="member" autoComplete="off" />
              </Field>
              <button className="btn outline-btn">
                Grant demo call access
              </button>
            </form>
            {account.delegated.map((id) => (
              <div key={id}>
                <code>{id}</code>
                <br />
                <button
                  className="text-link"
                  onClick={() => void change(id, false)}
                >
                  Remove call access
                </button>
              </div>
            ))}
            {message && <p role="status">{message}</p>}
          </>
        )}
      </div>
    </details>
  );
}

export default function Enquiries() {
  const user = useIdentity();
  const [account, setAccount] = useState<Account>();
  const [error, warn] = useState("");
  const [chosen, choose] = useState("");
  const [page, showPage] = useState(0);
  const [stars, filterStars] = useState(false);
  function view(n: number, starred: boolean) {
    choose("");
    setAccount(undefined);
    showPage(n);
    filterStars(starred);
    window.history.replaceState(null, "", "/enquiries/");
  }
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const rev = ++seq.current;
    try {
      const data = await api<Account>(undefined, undefined, page, stars);
      if (rev === seq.current) {
        setAccount(data);
        warn("");
      }
    } catch (e) {
      if (rev === seq.current) {
        setAccount(undefined);
        warn((e as Error).message);
      }
    }
  }, [page, stars]);
  useEffect(() => {
    if (!page && !stars)
      choose(new URLSearchParams(location.search).get("request") ?? "");
    if (user) void reload();
    return () => {
      seq.current++;
    };
  }, [user?.id, reload]);
  const active = user && account?.id === user.id ? account : undefined;
  const search =
    active?.searches.find((s) => s.id === chosen) ??
    (!chosen || stars ? active?.searches[0] : undefined);
  const running = active?.searches.find((s) => s.items.some(inFlight))?.id;
  const awaiting = active?.searches.some((s) => s.items.some(waitingForReport));
  const browserAwaiting = active?.searches.some((s) =>
    s.items.some(
      (h) =>
        h.browser &&
        !h.browser.stale &&
        ["reserved", "connected", "processing"].includes(h.browser.state),
    ),
  );
  useEffect(() => {
    if (!running && !awaiting && !browserAwaiting) return;
    let loading = false;
    const timer = setInterval(async () => {
      if (loading || document.hidden) return;
      loading = true;
      try {
        if (running) await api({ action: "refresh", id: running });
      } catch {
        /* Always read the last persisted status. */
      }
      await reload();
      loading = false;
    }, 5000);
    return () => clearInterval(timer);
  }, [running, awaiting, browserAwaiting, reload]);
  return (
    <>
      <Intro
        tag="Your SETU account"
        title="Saved enquiries"
        copy="Saved searches and practice history. Browser responses are not hospital confirmations."
      />
      <div className="wrap enquiry-layout">
        <div id="comparison" tabIndex={-1} className="stack">
          {error && (
            <>
              <p className="error" role="alert">
                {error}
              </p>
              <button className="text-link" onClick={() => void reload()}>
                Retry
              </button>
            </>
          )}
          {search && active ? (
            <Comparison
              key={search.id}
              search={search}
              allowed={active.allowed}
              enabled={active.enabled}
              browserEnabled={active.browserEnabled}
              browserStatus={active.browserStatus}
              reload={reload}
            />
          ) : (
            !error && (
              <h2 role="status">
                {user === null
                  ? "Sign in to see your enquiries."
                  : !active
                    ? "Checking your account…"
                    : stars
                      ? "Star a hospital in a saved comparison to see it here."
                      : chosen
                        ? "This search isn’t in your recent history."
                        : "Save your first shortlist from hospital discovery."}
              </h2>
            )
          )}
        </div>
        <aside
          className="stack saved-enquiries-sidebar"
          aria-label="Saved searches and account"
        >
          <h2 className="mobile-history-heading">Saved searches and account</h2>
          {user && <p className="hint">{user.email}</p>}
          <Link className="btn" href="/emergency/">
            Find hospitals →
          </Link>
          {user && (
            <Link className="text-link" href="/profiles/">
              <UsersRound size={19} />
              Profiles &amp; preferences
            </Link>
          )}
          <Link className="text-link" href="/rehearsal/">
            <AudioLines size={19} />
            Practice history
          </Link>
          <Link className="text-link" href="/rehearsal/?step=whatsapp">
            <WhatsAppIcon size={19} /> Preview a sample message
          </Link>
          {user === null && (
            <Link className="btn outline-btn" href="/sign-in/">
              Sign in
            </Link>
          )}
          {active && (!!active.searches.length || page > 0 || stars) && (
            <div className="history-filter">
              <button
                aria-pressed={!stars}
                onClick={() => {
                  if (stars || page) view(0, false);
                }}
              >
                All saved
              </button>
              <button
                aria-pressed={stars}
                onClick={() => {
                  if (!stars || page) view(0, true);
                }}
              >
                Favourites
              </button>
            </div>
          )}
          {!!active?.searches.length && (
            <div className="saved-searches">
              {active.searches.map((s) => (
                <button
                  className="saved-entry"
                  key={s.id}
                  aria-pressed={search?.id === s.id}
                  onClick={() => {
                    choose(s.id);
                    window.history.replaceState(
                      null,
                      "",
                      page || stars
                        ? "/enquiries/"
                        : "/enquiries/?request=" + s.id,
                    );
                    document.getElementById("comparison")?.focus();
                  }}
                >
                  <small>{stamp(s.created)}</small>
                  <strong>
                    {s.preferences.specialty ||
                      s.preferences.context ||
                      "Emergency care"}
                  </strong>
                  <span>
                    {s.items.length}{" "}
                    {s.items.length === 1 ? "listing" : "listings"} ·{" "}
                    {s.items.filter((h) => h.answers).length} with replies
                  </span>
                </button>
              ))}
            </div>
          )}
          {active && (page > 0 || active.more) && (
            <div className="flex flex-wrap gap-4 items-center">
              {page > 0 && (
                <button
                  className="text-link"
                  onClick={() => view(page - 1, stars)}
                >
                  ← Newer
                </button>
              )}
              <span>Page {page + 1}</span>
              {active.more && (
                <button
                  className="text-link"
                  onClick={() => view(page + 1, stars)}
                >
                  Older →
                </button>
              )}
            </div>
          )}
          {active && <Access account={active} reload={reload} />}
          {user && (
            <button
              className="text-link"
              onClick={() =>
                void signOut().catch(() => warn("Sign-out failed. Try again."))
              }
            >
              Sign out
            </button>
          )}
        </aside>
      </div>
    </>
  );
}
