"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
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
  reload,
}: {
  search: Saved;
  allowed: boolean;
  enabled: boolean;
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
  const p = search.preferences;
  const busy = search.items.some(inFlight);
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
      <p>
        {[p.context, p.bed, p.coverage].filter(Boolean).join(" · ") ||
          "General enquiry"}
      </p>
      <p className="demo-note">
        {!allowed
          ? "Saved for comparison. Only authorised presenters can make demo calls."
          : !enabled
            ? "Phone demos are switched off. Saved results remain available."
            : expired
              ? "This search has expired for calling. Start a new search for a fresh shortlist."
              : "Calls go only to the designated demo phone, one at a time. Charges apply."}
      </p>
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
                  {names[h.id]?.attribution?.map((a) => (
                    <small key={a}>{a}</small>
                  ))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Demo call</th>
              {search.items.map((h) => (
                <td key={h.id}>
                  <strong>{states[h.state]}</strong>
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
                    const answer = h.answers?.[k];
                    return (
                      <td key={h.id}>
                        {answer === "yes" ? (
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
      </p>
      {!busy &&
        search.items.some(
          (item) =>
            item.state === "ended" &&
            item.answers &&
            Object.values(item.answers).some(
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
          <strong>
            {account.admin
              ? "Administrator"
              : account.allowed
                ? "Demo presenter"
                : "Member"}
          </strong>
          <p className="hint">
            {!account.allowed
              ? "You can save and preview enquiries. Calling requires presenter access."
              : account.enabled
                ? "Demo calling is on. Each paid call requires confirmation."
                : "You have calling permission. Phone demos are switched off."}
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
  useEffect(() => {
    if (!running && !awaiting) return;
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
  }, [running, awaiting, reload]);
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
