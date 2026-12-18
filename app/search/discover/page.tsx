"use client";

import { useEffect, useState } from "react";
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
import { loadDraft } from "@/lib/session";
import type { RequestData } from "@/lib/demo";
import {
  type Discovery,
  type Facility,
  plans,
  trustedLink,
} from "@/lib/discovery/types";
import { prepareEnquiry } from "@/lib/discovery/enquiry";
import { SaveShortlist } from "@/components/SaveShortlist";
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
function Compare({ rows, draft }: { rows: Facility[]; draft: RequestData }) {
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
    [draft.specialty || "Emergency care", () => "Unverified"],
    [draft.bed || "Bed", () => "Unknown"],
    ["Deposit", () => "Unknown"],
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
                    {get(r)}
                  </th>
                ),
              )}
            </tr>
          ))}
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
    data.results.length <= 5 &&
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
  const [draft, setDraft] = useState<RequestData>();
  const [result, setResult] = useState<Discovery>();
  const [error, warn] = useState("");
  const [directoryOnly, offline] = useState(false);
  const [attempt, retry] = useState(0);
  const [checked, select] = useState<string[]>([]);
  const [detail, open] = useState<Facility>();
  const [comparing, compare] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    setDraft(loadDraft());
  }, []);
  useEffect(() => {
    if (!draft?.location) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("timeout"), 28000);
    async function search(request: RequestData) {
      try {
        const plan = plans.find((p) => p === request.coverage) || "";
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
            preference: request.ownership,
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
  }, [draft, attempt, directoryOnly]);
  const back = draft?.remote ? "/caregiver/" : "/emergency/";
  function again(local: boolean) {
    setResult(undefined);
    warn("");
    select([]);
    offline(local);
    retry((n) => n + 1);
  }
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
              ? "Searching for hospitals…"
              : !draft.location
                ? "Choose the patient’s location."
                : error
                  ? "Search interrupted."
                  : "No matching listings."
          }
          copy="For a life-threatening emergency, call 112 now. Don’t wait for SETU."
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
            <Link className="btn" href={back}>
              {waiting ? "Cancel search" : "Change location"}
            </Link>
            {error && (
              <button
                className="btn outline-btn"
                onClick={() => again(directoryOnly)}
              >
                Retry search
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
  return (
    <div className="discover">
      <Intro
        tag={
          live
            ? "Hospital discovery · Google Maps"
            : "Hospital discovery · Saved directory"
        }
        title="Your hospital shortlist."
        copy="For a life-threatening emergency, call 112 now. No hospitals have been contacted."
      />
      <div className="wrap discovery-layout">
        <aside className="location-summary">
          <Link href={back} className="text-link">
            <ArrowLeft size={16} /> Edit request
          </Link>
          <h2>
            <MapPin aria-hidden="true" />
            {result.location}
          </h2>
          <div className="totals">
            <strong className="display">{result.results.length}</strong>{" "}
            shortlisted from {result.found} listing
            {result.found !== 1 ? "s" : ""}
          </div>
          <p>
            {live
              ? "Sorted by estimated drive time in five-minute groups, then directory matches and preferences."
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
          <p className="hint">
            Emergency care, beds, coverage and costs are unverified.
          </p>
          <SaveShortlist receipt={result.receipt} draft={draft} />
        </aside>
        <section className="hospital-list" aria-label="Shortlisted hospitals">
          {result.results.map((r, i) => (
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
                <h2>{r.name}</h2>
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
                  <button className="text-link" onClick={() => open(r)}>
                    View details <ArrowUpRight size={16} />
                  </button>
                  <label className="select-compare">
                    <input
                      type="checkbox"
                      checked={checked.includes(r.id)}
                      disabled={checked.length === 2 && !checked.includes(r.id)}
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
          <p className="source-line">
            <Building2 size={18} />
            {live ? "Google Maps" : "Saved hospital directories"} ·{" "}
            {live
              ? "Travel times are estimates."
              : "Open details for source dates."}
          </p>
          {checked.length > 0 && (
            <div className="compare-actions choosing">
              <button
                className="btn"
                disabled={checked.length !== 2}
                onClick={() => compare(true)}
              >
                <Scale size={19} /> Compare hospitals ({checked.length}/2)
              </button>
              <button className="text-link" onClick={() => select([])}>
                Clear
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
          <Compare rows={selection} draft={draft} />
        </Dialog>
      )}
    </div>
  );
}
