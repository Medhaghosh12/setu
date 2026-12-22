"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  MapPin,
  ArrowUpRight,
  Scale,
  ArrowLeft,
  Clock3,
  Building2,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Intro } from "@/components/Ui";
import { Dialog } from "@/components/Site";
import { loadDraft, saveDraft } from "@/lib/session";
import type { RequestData } from "@/lib/demo";
import {
  type Discovery,
  type Facility,
  plans,
  trustedLink,
} from "@/lib/discovery/types";
import { prepareEnquiry } from "@/lib/discovery/enquiry";
import { SaveShortlist } from "@/components/SaveShortlist";
import { useIdentity } from "@/components/Identity";
import { api } from "@/lib/enquiry-client";
import { cacheProximity, enquiryPreferences } from "@/lib/proximity-cache";
import "./discovery.css";

const errors: Record<string, string> = {
  address_required:
    "GPS search needs Google Maps. Enter a six-digit PIN or an area and city to search the directory.",
  ambiguous:
    "We couldn’t identify a single location. Check the city and PIN or enter a more specific area.",
  india: "SETU currently searches within India. Choose a location in India.",
  location: "We couldn’t find that location. Check the address or try a PIN.",
  provider:
    "Google Maps didn’t return a usable response. Retry or choose the saved directory.",
  directory: "The directory couldn’t be loaded. Please try again.",
  invalid: "Enter a valid area and city or a six-digit PIN.",
  limited: "Too many searches. Wait a minute before trying again.",
  failed:
    "We couldn’t retrieve hospital results. Check your connection and retry.",
};
const scope = {
  area: "City or district",
  pin: "PIN match",
  locality: "Locality in address",
  nearby: "Google Maps",
};
function travel(r: Facility) {
  return r.durationSec === undefined || r.distanceM === undefined
    ? "Travel time unknown"
    : Math.max(1, Math.ceil(r.durationSec / 60)) +
        " min · " +
        (r.distanceM / 1000).toFixed(1) +
        " km by car";
}
function coverage(r: Facility, draft: RequestData) {
  return !draft.coverage
    ? "Skipped"
    : r.evidence
      ? "Directory match · acceptance unknown"
      : "No verified match · acceptance unknown";
}
function BranchActions({ row, draft }: { row: Facility; draft: RequestData }) {
  return (
    <div className="row-actions">
      {row.phone ? (
        <a className="text-link" href={"tel:" + row.phone}>
          Call
        </a>
      ) : null}
      {row.maps || row.address ? (
        <a
          className="text-link"
          href={
            "https://www.google.com/maps/dir/?api=1&origin=" +
            encodeURIComponent(draft.location) +
            "&destination=" +
            encodeURIComponent(row.name + ", " + row.address) +
            (row.scope === "nearby"
              ? "&destination_place_id=" + encodeURIComponent(row.id)
              : "")
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          Map
        </a>
      ) : (
        <span>Branch map unavailable.</span>
      )}
    </div>
  );
}
function Info({ item: r, draft }: { item: Facility; draft: RequestData }) {
  const source = r.evidence || r.listing;
  const enquiry = prepareEnquiry(r, draft);
  return (
    <>
      <p>
        {r.address} {r.pin && !r.address.includes(r.pin) && " · " + r.pin}
      </p>
      <p>
        {travel(r)} · {r.owner || "Ownership unknown"}
      </p>
      {draft.coverage && (
        <div className="evidence">
          {draft.coverage} · {coverage(r, draft)}
        </div>
      )}
      {source && (
        <div className="hint">
          <strong>{source.directory}</strong> ·{" "}
          {source.date === "Undated" ? "Source undated" : source.date}{" "}
          {source.reference && " · " + source.reference}
          {source.notes && <p>{source.notes}</p>}
          {trustedLink(source.url) && (
            <a
              className="text-link"
              href={trustedLink(source.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              View directory source <ArrowUpRight size={16} />
            </a>
          )}
        </div>
      )}
      {r.phone && <p>Listed phone · {r.phone}</p>}
      <div className="flex flex-wrap gap-4">
        {trustedLink(r.maps) && (
          <a
            href={trustedLink(r.maps)}
            target="_blank"
            rel="noreferrer"
            className="text-link"
          >
            Google Maps <ArrowUpRight size={16} />
          </a>
        )}
        {trustedLink(r.website) && (
          <a
            href={trustedLink(r.website)}
            target="_blank"
            rel="noreferrer"
            className="text-link"
          >
            Hospital website <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      {!r.phone && <p className="hint">Phone number unavailable.</p>}
      <h3>Questions for the hospital</h3>
      <ul className="questions">
        {enquiry.questions.map(({ field, text }) => (
          <li key={field}>{text}</li>
        ))}
      </ul>
      {enquiry.preferredDepositINR !== null && (
        <p className="hint">
          Your preferred deposit limit is ₹
          {enquiry.preferredDepositINR.toLocaleString("en-IN")}.
        </p>
      )}
      <p className="hint">
        No enquiry has been sent. Admission, capacity and costs remain unknown.
      </p>
    </>
  );
}
function Compare({
  rows,
  draft,
  remove,
}: {
  rows: Facility[];
  draft: RequestData;
  remove: (id: string) => void;
}) {
  const fields: [string, (r: Facility) => string][] = [
    ["Hospital", (r) => r.name],
    ["Location", (r) => r.address],
    ["Travel", travel],
    ["Ownership", (r) => r.owner || "Unknown"],
    ["Coverage", (r) => coverage(r, draft)],
    [
      "Source",
      (r) => r.evidence?.directory || r.listing?.directory || "Google Maps",
    ],
    [
      "Google reviews",
      (r) =>
        r.rating !== undefined && r.reviewCount !== undefined
          ? r.rating.toFixed(1) + " / 5 · " + r.reviewCount + " reviews"
          : "Not available",
    ],
  ];
  return (
    <>
      <p className="hint">
        No hospitals have been contacted. Verify availability and coverage
        directly.
      </p>
      <table aria-label="Hospital comparison" className="compare">
        <tbody>
          {fields.map(([k, get], i) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              {rows.map((r) =>
                i ? (
                  <td key={r.id}>{get(r)}</td>
                ) : (
                  <th scope="col" key={r.id}>
                    <span translate="no">{get(r)}</span>
                    <button
                      type="button"
                      className="text-link"
                      aria-label={"Remove " + r.name + " from comparison"}
                      onClick={() => remove(r.id)}
                    >
                      Remove from comparison
                    </button>
                  </th>
                ),
              )}
            </tr>
          ))}
          <tr>
            <th scope="row">Contact and directions</th>
            {rows.map((r) => (
              <td key={r.id}>
                <BranchActions row={r} draft={draft} />
                {(r.reviewsUrl || r.maps) && r.rating !== undefined && (
                  <a
                    className="text-link"
                    href={r.reviewsUrl || r.maps}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Google reviews
                  </a>
                )}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </>
  );
}
function valid(data: Discovery) {
  return (
    ["google", "directory"].includes(data?.source) &&
    typeof data.location === "string" &&
    typeof data.plan === "string" &&
    Number.isInteger(data.found) &&
    Array.isArray(data.results) &&
    data.results.length <= 2000 &&
    (data.found === 0) === (data.results.length === 0) &&
    data.found >= data.results.length &&
    new Set(data.results.map((r) => r.id)).size === data.results.length &&
    data.results.every(
      (r) =>
        r &&
        typeof r.id === "string" &&
        typeof r.name === "string" &&
        typeof r.address === "string" &&
        typeof r.pin === "string" &&
        typeof r.owner === "string" &&
        (r.scope === "nearby") === (data.source === "google") &&
        (r.durationSec === undefined ||
          (data.source === "google" &&
            Number.isFinite(r.durationSec) &&
            r.durationSec >= 0 &&
            Number.isFinite(r.distanceM) &&
            r.distanceM! >= 0)) &&
        (!r.evidence || (!!data.plan && !!trustedLink(r.evidence.url))) &&
        (data.source === "google" || !!trustedLink(r.listing?.url)) &&
        Object.hasOwn(scope, r.scope),
    )
  );
}
export default function DiscoveryPage() {
  const user = useIdentity();
  const [voiceFlow, setVoiceFlow] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState("");
  const prepared = useRef("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [prepareAttempt, retryPreparation] = useState(0);
  const [draft, setDraft] = useState<RequestData>();
  const [result, setResult] = useState<Discovery>();
  const [error, warn] = useState("");
  const [directoryOnly, offline] = useState(false);
  const [attempt, retry] = useState(0);
  const [checked, select] = useState<string[]>([]);
  const [visible, setVisible] = useState(5);
  const [radiusM, setRadius] = useState<number>();
  const [detail, open] = useState<Facility>();
  const [comparing, compare] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    setDraft(loadDraft());
    try {
      setVoiceFlow(sessionStorage.getItem("setu.voice.flow") === "top-two");
    } catch {}
  }, []);
  useEffect(() => {
    if (!draft?.location) return;
    if (voiceFlow && user === undefined) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("timeout"), 28000);
    async function search(request: RequestData) {
      try {
        const plan =
          plans.find((p) => p === request.coverage) ||
          (["ReAssure 2.0", "ReAssure 3.0"].includes(request.coverage)
            ? "ReAssure 2.0 / 3.0"
            : "");
        const response = await fetch("/api/discovery", {
          method: "POST",
          signal: controller.signal,
          cache: "no-store",
          referrerPolicy: "no-referrer",
          headers: {
            "Content-Type": "application/json",
            "X-Setu-Shortlist": "1",
          },
          body: JSON.stringify({
            action: "search",
            location: request.location,
            plan,
            preference: request.hospitalTypes?.length
              ? request.hospitalTypes.join("|")
              : request.ownership,
            expanded: true,
            ...(voiceFlow ? { shortlistSize: 2 } : {}),
            ...(radiusM ? { radiusM } : {}),
            directoryOnly,
          }),
        });
        if (controller.signal.aborted) return;
        if (response.status === 429) {
          warn("limited");
          return;
        }
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok || !valid(data) || data.plan !== plan) {
          warn(Object.hasOwn(errors, data?.error) ? data.error : "failed");
          return;
        }
        setResult(data);
        try {
          const old = JSON.parse(
            sessionStorage.getItem("setu.discovery.selection") || "null",
          );
          const key = JSON.stringify([
            request.location,
            request.hospitalTypes || [],
            request.coverage,
          ]);
          if (old?.key === key && Array.isArray(old.ids))
            select(
              old.ids.filter((id: string) =>
                data.results.some((r: Facility) => r.id === id),
              ),
            );
        } catch {}
      } catch {
        if (
          !controller.signal.aborted ||
          controller.signal.reason === "timeout"
        )
          warn("failed");
      } finally {
        clearTimeout(timeout);
      }
    }
    void search(draft);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [
    draft,
    attempt,
    directoryOnly,
    radiusM,
    voiceFlow,
    user?.id,
    user === undefined,
  ]);
  useEffect(() => {
    if (
      !voiceFlow ||
      !user ||
      !draft ||
      !result?.receipt ||
      !result.results.length
    )
      return;
    const key = result.receipt.signature + ":" + prepareAttempt;
    if (prepared.current === key) return;
    prepared.current = key;
    setPreparing(true);
    setPrepareError("");
    void api<{ id: string }>({
      action: "save",
      receipt: result.receipt,
      preferences: enquiryPreferences(draft),
    })
      .then(({ id }) => {
        if (!mounted.current || prepared.current !== key) return;
        cacheProximity(id, result, draft.location);
        location.assign(
          "/enquiries/?request=" + encodeURIComponent(id) + "&voice=1",
        );
      })
      .catch((error) => {
        if (mounted.current && prepared.current === key) {
          setPrepareError(error.message);
          setPreparing(false);
        }
      });
  }, [draft, result, user?.id, voiceFlow, prepareAttempt]);
  useEffect(() => {
    if (!draft || !result) return;
    try {
      sessionStorage.setItem(
        "setu.discovery.selection",
        JSON.stringify({
          key: JSON.stringify([
            draft.location,
            draft.hospitalTypes || [],
            draft.coverage,
          ]),
          ids: checked,
        }),
      );
    } catch {}
  }, [checked, draft, result]);
  function includePrivate() {
    if (!draft) return;
    const types = [
      ...new Set([
        ...(draft.hospitalTypes || draft.ownership.split("|").filter(Boolean)),
        "Private",
      ]),
    ];
    const next = { ...draft, hospitalTypes: types, ownership: types.join("|") };
    saveDraft(next);
    setDraft(next);
    setResult(undefined);
    select([]);
    setVisible(5);
    warn("");
  }
  const back = draft?.remote ? "/caregiver/" : "/emergency/";
  function again(local: boolean) {
    setResult(undefined);
    warn("");
    select([]);
    offline(local);
    retry((n) => n + 1);
  }
  if (preparing || (voiceFlow && user && result?.receipt && !prepareError))
    return (
      <div className="wrap section" role="status">
        <h1>Preparing two hospital enquiries…</h1>
        <p>
          Your voice workspace will open next. No conversation has started yet.
        </p>
      </div>
    );
  if (!draft)
    return (
      <div className="wrap" role="status">
        Loading your request…
      </div>
    );
  if (!draft.location || error || !result?.results.length) {
    const waiting = draft.location && !result && !error;
    return (
      <div className="discover">
        <Intro
          tag="Hospital discovery"
          title={
            waiting
              ? "Finding hospitals…"
              : !draft.location
                ? "Choose the patient’s location."
                : error
                  ? "We couldn’t load hospitals. Try again."
                  : result?.categoryUnconfirmed
                    ? "No nearby hospitals listed as government"
                    : draft.hospitalTypes?.length === 1 &&
                        draft.hospitalTypes[0] === "Government"
                      ? "No government hospitals found nearby"
                      : "No hospitals matched your search."
          }
          copy=""
        />
        <div className="wrap stack">
          {waiting ? (
            <p role="status">Checking listings for {draft.location}…</p>
          ) : error ? (
            <p className="error" role="alert">
              {errors[error]}
            </p>
          ) : draft.location ? (
            <p role="status">
              No{" "}
              {result?.source === "directory"
                ? "saved directory"
                : "nearby Google Maps"}{" "}
              results for {draft.location}. This does not rule out other
              hospitals in the area. Try a nearby PIN or the city name.
            </p>
          ) : null}
          <div className="form-actions">
            {!waiting && draft.location && radiusM !== 50000 && (
              <button
                className="btn outline-btn"
                onClick={() => {
                  setResult(undefined);
                  warn("");
                  setRadius(50000);
                }}
              >
                Search a wider area
              </button>
            )}
            {!waiting &&
              draft.hospitalTypes?.includes("Government") &&
              !draft.hospitalTypes.includes("Private") && (
                <button className="btn outline-btn" onClick={includePrivate}>
                  Include private hospitals
                </button>
              )}
            <Link
              className="btn"
              href={
                waiting
                  ? back
                  : draft.remote
                    ? "/caregiver/#preferences"
                    : "/emergency/preferences/"
              }
            >
              {waiting ? "Cancel search" : "Edit preferences"}
            </Link>
            {error && (
              <button
                className="btn outline-btn"
                onClick={() => again(directoryOnly)}
              >
                Try again
              </button>
            )}
            {(error === "provider" || result?.source === "google") &&
              !directoryOnly && (
                <button className="btn outline-btn" onClick={() => again(true)}>
                  Search saved directory
                </button>
              )}
          </div>
        </div>
      </div>
    );
  }
  const live = result.source === "google";
  const matches = result.results.filter((r) => r.evidence).length;
  const selection = checked.map((id) =>
    result.results.find((r) => r.id === id)!,
  );
  const fartherOnly =
    live &&
    result.results.every(
      (r) => r.distanceM !== undefined && r.distanceM > 7500,
    );
  return (
    <div className="discover">
      <Intro
        tag={
          live
            ? "Hospital discovery · Google Maps"
            : "Hospital discovery · Saved directory"
        }
        title={
          result.location
            ? "Hospitals near " + result.location
            : "Hospitals near the patient"
        }
        copy="Compare travel estimates and hospital details."
      />
      <div className="wrap discovery-layout">
        <aside className="location-summary">
          <Link href={back} className="text-link">
            <ArrowLeft size={16} /> Edit search
          </Link>
          <h2>Search preferences</h2>
          <Link
            className="text-link"
            href={
              draft.remote
                ? "/caregiver/#preferences"
                : "/emergency/preferences/"
            }
          >
            Edit preferences
          </Link>
          <p>{draft.hospitalTypes?.join(" · ") || "All hospitals"}</p>
          <div className="totals">
            Showing {Math.min(visible, result.results.length)} of {result.found}{" "}
            hospitals
          </div>
          <p>
            {live
              ? "By driving distance"
              : result.results.every((r) => r.scope === "area")
                ? "City or district listings only. Enter a PIN to narrow the search."
                : "Local directory matches first. Travel estimates unavailable."}
          </p>
          {result.partial && (
            <p className="error" role="status">
              The wider search failed. Showing only the initial results.
            </p>
          )}
          {result.routeIssue && (
            <p className="error" role="status">
              Some routes are unavailable. Missing estimates appear last.
            </p>
          )}
          {draft.coverage && (
            <div className="coverage-note">
              <strong>{draft.coverage}</strong>
              <p>
                {result.directoryIssue
                  ? "Some directory checks failed."
                  : !result.plan
                    ? "No directory for this plan."
                    : matches
                      ? matches +
                        " possible directory match" +
                        (matches === 1 ? "" : "es") +
                        "."
                      : "No plan match on this shortlist."}{" "}
                Confirm coverage directly.
              </p>
            </div>
          )}

          {fartherOnly && (
            <div className="coverage-note" role="status">
              <strong>The matching hospitals are farther away.</strong>
              <p>
                The first listed match is {travel(result.results[0])}. Hospital
                types have not changed.
              </p>
              <a className="text-link" href="#hospital-results">
                View hospitals
              </a>
              {draft.hospitalTypes?.includes("Government") &&
                !draft.hospitalTypes.includes("Private") && (
                  <button className="text-link" onClick={includePrivate}>
                    Include private hospitals
                  </button>
                )}
            </div>
          )}
        </aside>
        <section
          id="hospital-results"
          className="hospital-list"
          aria-label="Shortlisted hospitals"
        >
          <p className="hint">Call the hospital to check availability.</p>
          {result.results.slice(0, visible).map((r, i) => (
            <motion.article
              className="facility-row"
              key={r.id}
              initial={reduced ? false : { opacity: 0.7, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="display ordinal" aria-hidden="true">
                0{i + 1}
              </div>
              <div className="facility-data">
                <div className="eyebrow">
                  {scope[r.scope]}
                  {r.owner && " · " + r.owner}
                </div>
                <h2 translate="no">{r.name}</h2>
                {r.rating !== undefined &&
                  r.reviewCount !== undefined &&
                  (r.reviewsUrl || r.maps) && (
                    <a
                      className="text-link"
                      href={r.reviewsUrl || r.maps}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ★ {r.rating.toFixed(1)} ({r.reviewCount} Google reviews)
                    </a>
                  )}
                <p>
                  {r.address}
                  {r.pin && !r.address.includes(r.pin) && " · " + r.pin}
                </p>
                {live && (
                  <strong className="drive">
                    <Clock3 size={17} />
                    {travel(r)}
                  </strong>
                )}
                {r.evidence && (
                  <p className="evidence">
                    {live ? "Possible match for" : "Listed for"} {result.plan} ·
                    Verify acceptance
                  </p>
                )}

                <div className="row-actions">
                  <BranchActions row={r} draft={draft} />
                  <button className="text-link" onClick={() => open(r)}>
                    View details <ArrowUpRight size={16} />
                  </button>
                  <label className="select-compare">
                    <input
                      type="checkbox"
                      checked={checked.includes(r.id)}
                      disabled={false}
                      aria-label={"Compare " + r.name}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...checked, r.id]
                            : checked.filter((id) => id !== r.id),
                        )
                      }
                    />{" "}
                    Compare
                  </label>
                </div>
                {r.attribution?.length ? (
                  <small>{r.attribution.join(", ")}</small>
                ) : null}
              </div>
            </motion.article>
          ))}
          {result.results.length > 5 && (
            <div className="flex flex-wrap gap-4">
              {visible < result.results.length && (
                <button
                  className="text-link"
                  onClick={() => setVisible(result.results.length)}
                >
                  Show all {result.results.length} hospitals
                </button>
              )}
              {visible > 5 && (
                <button className="text-link" onClick={() => setVisible(5)}>
                  Show fewer
                </button>
              )}
            </div>
          )}
          <p className="source-line">
            <Building2 size={18} />
            {live ? "Google Maps" : "Saved hospital directories"} ·{" "}
            {live
              ? "Travel times are estimates."
              : "Open details for source dates."}
          </p>
          {checked.length > 0 && (
            <div className="compare-actions choosing">
              {checked.length === 1 && (
                <p>Select at least two hospitals to compare.</p>
              )}
              <button
                className="btn"
                disabled={checked.length < 2}
                onClick={() => compare(true)}
              >
                <Scale size={19} /> Compare {checked.length} hospitals
              </button>
              <button className="text-link" onClick={() => select([])}>
                Clear selection
              </button>
            </div>
          )}
          <SaveShortlist
            receipt={result.receipt}
            draft={draft}
            refresh={() => again(directoryOnly)}
          />
          {prepareError && (
            <div className="stack">
              <p role="alert">{prepareError}</p>
              <button
                type="button"
                className="btn outline-btn"
                onClick={() => retryPreparation((value) => value + 1)}
              >
                Retry voice enquiries
              </button>
            </div>
          )}
        </section>
      </div>
      {detail && (
        <Dialog title={detail.name} close={() => open(undefined)}>
          <Info item={detail} draft={draft} />
        </Dialog>
      )}
      {comparing && (
        <Dialog title="Compare hospitals" close={() => compare(false)}>
          <Compare
            rows={selection}
            draft={draft}
            remove={(id) => {
              const next = checked.filter((x) => x !== id);
              select(next);
              if (next.length < 2) compare(false);
            }}
          />
        </Dialog>
      )}
    </div>
  );
}
