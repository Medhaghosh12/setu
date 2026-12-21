"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { leadingMatch, requirementMatches } from "@/lib/comparison";
import dynamic from "next/dynamic";
import {
  browserRequest,
  browserStates,
  browserStatusMessages,
} from "@/lib/browser-voice";
import { Star, UsersRound, AudioLines } from "lucide-react";
import { Intro, Field } from "@/components/Ui";
import { Dialog } from "@/components/Site";
import WhatsAppUpdate from "@/components/WhatsAppUpdate";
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
  const [browserTarget, chooseBrowser] = useState<Item>();
  const openedVoice = useRef(false);
  useEffect(() => {
    if (
      openedVoice.current ||
      !browserEnabled ||
      new URLSearchParams(location.search).get("voice") !== "1"
    )
      return;
    const first = search.items.find(
      (h) => !h.browser && (h.name || names[h.id]),
    );
    if (first) {
      openedVoice.current = true;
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
  const leading = leadingMatch(search.items, p);
  const busy = search.items.some(inFlight);
  const voiceBusy = search.items.some(
    (h) =>
      h.browser &&
      !h.browser.stale &&
      ["reserved", "connected"].includes(h.browser.state),
  );
  const nextHospital = search.items.find(
    (h) => !h.browser && (h.name || names[h.id]),
  );
  const completed = search.items.filter(
    (h) => h.browser?.state === "done",
  ).length;
  const expired = Date.now() - Date.parse(search.created) > 3600000;
  const name = (h: Item) =>
    h.name || names[h.id]?.name || "Listing " + h.position;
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
    if (search.source !== "google") return;
    let active = true;
    void api<Record<string, Listing | null>>({ action: "names", id: search.id })
      .then((data) => {
        if (!active) return;
        setNames(data);
        if (search.items.some((row) => !data[row.id]))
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
  }, [search.id, search.source]);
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
          <p className="eyebrow">Hospital enquiry workspace</p>
          <h3>Speak, then compare</h3>
          <p>
            You play each hospital’s receptionist. SETU asks about your saved
            request and extracts the replies into this comparison.
          </p>
        </div>
        <strong>
          {completed} of {search.items.length} hospital conversations analysed
        </strong>
        {nextHospital && (
          <button
            className="btn"
            disabled={!browserEnabled || busy || voiceBusy}
            onClick={() => chooseBrowser(nextHospital)}
          >
            Start next hospital enquiry →
          </button>
        )}
        <p className="hint">
          Each conversation is separate. Missing and ambiguous replies stay
          unknown. No hospital is called.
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
              ? "Checking for practice answers…"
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
      <div
        className="sheet-scroll"
        role="region"
        aria-label="Demo comparison"
        tabIndex={0}
      >
        <table>
          <caption className="sr-only">
            Roleplay replies. No hospital has confirmed availability.
          </caption>
          <thead>
            <tr>
              <th scope="col">Hospital</th>
              {search.items.map((h) => (
                <th key={h.id} scope="col">
                  <span className="sheet-index">
                    0{h.position}
                    <button
                      className="star-toggle"
                      aria-label={"Favourite " + name(h)}
                      aria-pressed={!!h.favourite}
                      disabled={savingStar}
                      onClick={() => void star(h)}
                    >
                      <Star
                        size={19}
                        fill={h.favourite ? "currentColor" : "none"}
                      />
                    </button>
                  </span>
                  {name(h)}
                  {leading === h.id && <span className="match-badge">More matched requirements</span>}
                  <div className="hospital-actions">
                    {names[h.id]?.phone ? <a href={"tel:" + names[h.id]!.phone!.replace(/[^+\d]/g, "")} aria-label={"Call " + name(h)}>Call hospital</a> : <small>Phone unavailable</small>}
                    {names[h.id]?.maps && <a href={names[h.id]!.maps} target="_blank" rel="noopener noreferrer" aria-label={"Map for " + name(h)}>Open map ↗</a>}
                  </div>
                  {names[h.id]?.attribution?.map((a) => (
                    <small key={a}>{a}</small>
                  ))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Requested criteria matched</th>
              {search.items.map(h => {const score = requirementMatches(h, p); return <td key={h.id} className={leading === h.id ? "match-leader" : undefined}><strong>{score.matched} / {score.total} matched</strong><small>{score.unknown} unknown</small>{score.unavailable && <small>A requested care requirement is unavailable</small>}</td>;})}
            </tr>
            <tr>
              <th scope="row">Enquiry session</th>
              {search.items.map((h) => (
                <td key={h.id}>
                  <strong>
                    {h.browser
                      ? browserStates[h.browser.state]
                      : states[h.state]}
                  </strong>
                  {h.browser && (
                    <small>Browser roleplay · {stamp(h.browser.updated)}</small>
                  )}
                  {h.browser?.state === "done" &&
                    !Object.keys(h.browser.answers || {}).length && (
                      <small>No usable practice answers received</small>
                    )}
                  {h.browser &&
                    !["done", "failed"].includes(h.browser.state) && (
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
                    disabled={
                      !browserEnabled || busy || !(h.name || names[h.id])
                    }
                    aria-describedby="browser-voice-status"
                    title={
                      !browserEnabled
                        ? browserNotice
                        : busy
                          ? "Wait for the active enquiry to finish."
                          : !(h.name || names[h.id])
                            ? "Waiting for the hospital name to load."
                            : "Speak with SETU as this hospital's admissions receptionist."
                    }
                    onClick={() => chooseBrowser(h)}
                    aria-label={"Start browser demo for " + name(h)}
                  >
                    <span className="voice-start-icon"><AudioLines size={21} aria-hidden="true" /></span>
                    <span className="voice-start-copy"><strong>Start voice enquiry</strong><small>You play the admissions desk</small></span>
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
                        (canDial
                          ? "Call demo phone for "
                          : "Preview enquiry for ") + name(h)
                      }
                      disabled={sending || !(h.name || names[h.id])}
                      onClick={() => select(h)}
                    >
                      {canDial ? "Call demo phone" : "Preview enquiry"}
                    </button>
                  )}
                </td>
              ))}
            </tr>
            {(Object.keys(labels) as (keyof typeof fields)[])
              .filter(
                (k) =>
                  p.coverage ||
                  ![
                    "scheme",
                    "cashless",
                    "approval",
                    "cashless_deposit",
                  ].includes(k),
              )
              .map((k) => (
                <tr key={k}>
                  <th scope="row">{labels[k]}</th>
                  {search.items.map((h) => {
                    const answer = h.browser
                      ? h.browser.answers?.[k]
                      : h.answers?.[k];
                    return (
                      <td key={h.id}>
                        {h.hospitalType === "Government" &&
                        [
                          "deposit",
                          "estimated_cost",
                          "cashless_deposit",
                        ].includes(k) ? (
                          "Not asked · Government hospital"
                        ) : k === "deposit" && h.browser?.range ? (
                          "₹" +
                          h.browser.range.min.toLocaleString("en-IN") +
                          "–₹" +
                          h.browser.range.max.toLocaleString("en-IN")
                        ) : answer === "yes" ? (
                          "Yes"
                        ) : answer === "no" ? (
                          "No"
                        ) : typeof answer === "number" ? (
                          "₹" + answer.toLocaleString("en-IN")
                        ) : (
                          <span className="unconfirmed">Unknown</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="hint">
        {search.source === "google" ? "Google Maps" : "Saved directory"} ·
        Responses are roleplay only. No bed is reserved. Coverage, admission and
        costs are unverified.
        {" "}Match counts use confirmed requested care, coverage and deposit-budget answers only. Unknowns earn no points. No preference is highlighted on a tie or before both enquiries finish. This is not a clinical recommendation.
      </p>
      {browserTarget && (
        <Dialog title="Browser voice" close={() => chooseBrowser(undefined)}>
          <BrowserVoice
            key={browserTarget.id}
            enquiry={browserTarget.id}
            name={name(browserTarget)}
            preferences={p}
            reload={reload}
            finish={() => chooseBrowser(undefined)}
            next={
              search.items.some(
                (h) =>
                  h.id !== browserTarget.id &&
                  !h.browser &&
                  (h.name || names[h.id]),
              )
                ? () =>
                    chooseBrowser(
                      search.items.find(
                        (h) =>
                          h.id !== browserTarget.id &&
                          !h.browser &&
                          (h.name || names[h.id]),
                      ),
                    )
                : undefined
            }
          />
        </Dialog>
      )}
      {!busy &&
        search.items.some(
          (item) =>
            (item.browser
              ? item.browser.state === "done"
              : item.state === "ended") &&
            (item.browser ? item.browser.answers : item.answers) &&
            Object.values(
              (item.browser ? item.browser.answers : item.answers) || {},
            ).some(
              (answer) =>
                answer === "yes" ||
                answer === "no" ||
                typeof answer === "number",
            ),
        ) && <WhatsAppUpdate key={search.id} language={p.language} />}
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
        tag="Your SETU account · Demo"
        title="Saved enquiries."
        copy="These are practice responses. For a life-threatening emergency, call 112 now."
      />
      <div className="wrap enquiry-layout">
        <aside className="stack">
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
            Voice rehearsal
          </Link>
          <Link className="text-link" href="/rehearsal/?step=whatsapp">
            <WhatsAppIcon size={19} /> WhatsApp demo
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
      </div>
    </>
  );
}
