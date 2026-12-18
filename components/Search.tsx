"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { getDemoUpdate, scenarioFor, type Update } from "@/lib/updates";
import Link from "next/link";
import { Dialog } from "./Site";
import WhatsAppUpdate from "./WhatsAppUpdate";
import { Intro, Status, Workspace } from "./Ui";
import {
  bedStatus,
  capability,
  schemeStatus,
  deposit,
  sortResults,
  type RequestData,
  type Search,
  type Result,
  type Snapshot,
} from "@/lib/demo";
import { loadSearch, saveSearch, storageError } from "@/lib/session";

type View = "progress" | "results" | "compare" | "detail";
type Props = {
  at: number;
  paused: boolean;
  search: Search;
  live: Snapshot;
  update: (s: Search) => void;
};
const resultsUrl = "/search/results/";
const details = (r: Result) => "/search/hospital/?id=" + r.id;
function time(r: Result) {
  return r.reportedAt
    ? new Date(r.reportedAt).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "";
}
function Bed({ r, req }: { r: Result; req: RequestData }) {
  return (
    <Status
      tone={
        r.report?.available === true
          ? "yes"
          : r.report?.available === false
            ? "no"
            : r.phase === "Unanswered" || r.phase === "Cancelled"
              ? "unknown"
              : "pending"
      }
    >
      {bedStatus(r, req)}
    </Status>
  );
}
function Card({
  r,
  req,
  children,
}: {
  r: Result;
  req: RequestData;
  children?: React.ReactNode;
}) {
  return (
    <article className="card result">
      <h3>{r.name}</h3>
      <p className="sub">
        {r.type} · {r.km} km · {r.minutes} min
      </p>
      <Bed r={r} req={req} />
      <p>{req.coverage ? schemeStatus(r, req) : capability(r, req)}</p>
      <p className="sub">{deposit(r)}</p>
      <small>
        {r.report ? "Simulated reply · " + time(r) : "Demo data"} · No
        reservation
      </small>
      {children}
    </article>
  );
}
function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap stack">
      <h2>{children}</h2>
      <Link className="btn" href="/emergency/">
        Start a new search
      </Link>
    </div>
  );
}
export default function SearchScreen({ view }: { view: View }) {
  const [search, set] = useState<Search | null>();
  const [event, receive] = useState<Update | null>(null);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    set(loadSearch());
  }, []);
  const start = search?.started;
  const stop = search?.stopped;
  const scenario = scenarioFor(search?.request.location ?? "");
  useEffect(() => {
    if (start === undefined) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const next = await getDemoUpdate(
          scenario,
          controller.signal,
          start || undefined,
          stop,
        );
        if (controller.signal.aborted) return;
        if (!start) {
          const draft = loadSearch();
          if (!draft || draft.started) return;
          const current = { ...draft, started: next.start };
          if (!saveSearch(current)) {
            setError(storageError);
            return;
          }
          set(current);
        }
        receive(next);
        setPaused(false);
        if (!next.snapshot.done && start) timer = setTimeout(refresh, 1200);
      } catch {
        if (!controller.signal.aborted) setPaused(true);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [start, stop, scenario, attempt]);

  if (search === null) return <Empty>No active search in this tab.</Empty>;
  const retryNotice = paused && (
    <div className="wrap update-error" role="alert">
      <p>
        <strong>Updates paused.</strong> We couldn’t retrieve the latest demo
        results. {event && "Only earlier data is shown."} Don’t wait for SETU in
        an emergency.
      </p>
      <button
        className="btn outline-btn"
        onClick={() => {
          setPaused(false);
          retry((n) => n + 1);
        }}
      >
        Retry updates
      </button>
    </div>
  );
  if (!search || !event || (stop !== undefined && !event.snapshot.done))
    return (
      retryNotice || (
        <div className="wrap" role={error ? "alert" : "status"}>
          {error || "Loading your demo search…"}
        </div>
      )
    );
  function update(s: Search) {
    if (!saveSearch(s)) {
      setError(storageError);
      return;
    }
    set(s);
    if (s.stopped) setPaused(false);
  }
  const props = { search, live: event.snapshot, update, at: event.at, paused };
  return (
    <>
      {retryNotice}
      {error && (
        <div className="wrap error" role="alert">
          {error}
        </div>
      )}
      {view === "progress" && <Progress {...props} />}
      {view === "results" && <Results {...props} />}
      {view === "compare" && <Compare {...props} />}
      {view === "detail" && <Detail {...props} />}
    </>
  );
}

function Metric({ value }: { value: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      key={value}
      className="display"
      initial={reduced ? false : { opacity: 0.5, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.23 }}
    >
      {value}
    </motion.span>
  );
}
function Progress({ search, live, update, at, paused }: Props) {
  const reduced = useReducedMotion();
  const first = live.results.find((r) => r.report);
  const title = paused
    ? "Enquiry updates paused."
    : search.stopped
      ? "Remaining enquiries cancelled."
      : live.done
        ? "Enquiries complete."
        : "We’re checking your options.";
  return (
    <>
      <Intro
        tag="Hospital enquiries  ·  Simulated demo"
        title={title}
        copy="These are sample responses. No hospitals are being called. Do not delay urgent care."
      />
      <section className="wrap progress">
        <div className="metrics" aria-live="polite">
          <div className="lilac">
            <Metric value={live.found} />
            Facilities found
          </div>
          <div className="mint">
            <Metric value={live.started} />
            Enquiries started
          </div>
          <div className="peach">
            <Metric value={live.replies} />
            Replies received
          </div>
        </div>
        <div className="activity">
          <div className="card">
            <h2>Enquiry activity</h2>
            <p className="hint">
              {search.request.location} · {search.request.context} · Demo only
            </p>
            {!live.results.length && (
              <p role="status">
                {paused
                  ? "Waiting for a connection."
                  : search.stopped
                    ? "Search stopped."
                    : live.found
                      ? "Shortlisting five facilities…"
                      : "Finding nearby facilities…"}
              </p>
            )}
            {live.results.map((r) => (
              <div className="activity-row" key={r.id}>
                <strong>{r.name}</strong>
                <motion.span
                  key={r.phase}
                  initial={reduced ? false : { opacity: 0.4, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={
                    r.report
                      ? "text-forest"
                      : r.phase === "Unanswered"
                        ? "text-muted"
                        : "text-purple"
                  }
                >
                  {r.report ? "✓ " : r.phase === "Unanswered" ? "? " : ""}
                  {r.phase}
                </motion.span>
              </div>
            ))}
            {live.done ? (
              <Link href="/emergency/" className="btn outline-btn">
                New search
              </Link>
            ) : (
              <button
                className="btn outline-btn"
                onClick={() => update({ ...search, stopped: at })}
              >
                Cancel remaining enquiries
              </button>
            )}
          </div>
          <div className="early lilac">
            <div className="eyebrow">
              {live.done ? "Demo results" : "Early result"}
            </div>
            {first ? (
              <Card r={first} req={search.request} />
            ) : (
              <div className="card" role="status">
                <h3>
                  {paused
                    ? "No replies to display"
                    : live.done
                      ? "No replies received"
                      : "Waiting for the first reply"}
                </h3>
                <p>Unanswered enquiries leave availability unknown.</p>
              </div>
            )}
            {live.results.length > 0 && (
              <Link className="btn" href={resultsUrl}>
                View available results →
              </Link>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
function Results({ search, live, update }: Props) {
  const [order, sort] = useState("All facilities");
  const { selected, request } = search;
  const rows = sortResults(live.results, order, request);
  const coverageSkipped = order === "Coverage" && !request.coverage;
  return (
    <>
      <Intro
        tag="Hospital options  ·  Demo data"
        title="Here are your next steps."
        copy="Staff-reported information is time-sensitive. Admission and insurance are not guaranteed."
      />
      <section className="wrap results stack">
        <div className="filters" aria-label="Order facilities">
          {["All facilities", "Government first", "Coverage", "Distance"].map(
            (label) => (
              <button
                key={label}
                aria-pressed={order === label}
                className={"btn " + (order === label ? "" : "outline-btn")}
                onClick={() => sort(label)}
              >
                {label}
              </button>
            ),
          )}
        </div>
        <div className="results-summary">
          <p className="hint" role="status">
            {coverageSkipped
              ? "Coverage was skipped. No scheme information was requested."
              : search.request.location +
                " · " +
                live.replies +
                " simulated replies" +
                (search.stopped ? " · Remaining enquiries cancelled" : "")}
          </p>
          <Link className="text-link" href="/search/progress/">
            View enquiry progress →
          </Link>
        </div>
        {!rows.length &&
          (live.done ? (
            <Empty>No facilities to show.</Empty>
          ) : (
            <p>Preparing your shortlist…</p>
          ))}
        <div className="result-grid">
          {rows.map((r) => {
            const checked = selected.includes(r.id);
            return (
              <Card key={r.id} r={r} req={request}>
                <Link
                  className="btn outline-btn"
                  href={details(r)}
                  aria-label={"View details for " + r.name}
                >
                  View details
                </Link>
                <label className="select-compare">
                  <input
                    type="checkbox"
                    aria-label={"Compare " + r.name}
                    checked={checked}
                    disabled={!checked && selected.length === 2}
                    onChange={() =>
                      update({
                        ...search,
                        selected: checked
                          ? selected.filter((id) => id !== r.id)
                          : [...selected, r.id],
                      })
                    }
                  />
                  Compare
                </label>
              </Card>
            );
          })}
        </div>
        {rows.length > 0 && (
          <div
            className={"compare-actions" + (selected.length ? " choosing" : "")}
          >
            {selected.length === 2 ? (
              <Link href="/search/compare/" className="btn">
                Compare selected hospitals
              </Link>
            ) : (
              <button className="btn" disabled>
                Compare selected hospitals
              </button>
            )}
            <span className="hint" aria-live="polite">
              {selected.length} of 2 selected
            </span>
            {selected.length > 0 && (
              <button
                className="text-link"
                onClick={() => update({ ...search, selected: [] })}
              >
                Clear
              </button>
            )}
          </div>
        )}
        <Link className="text-link" href="/emergency/">
          Start a new search
        </Link>
      </section>
    </>
  );
}
function Compare({ search, live }: Props) {
  const rows = search.selected
    .map((id) => live.results.find((r) => r.id === id))
    .filter((r): r is Result => !!r);
  const req = search.request;
  if (rows.length !== 2)
    return (
      <div className="wrap">
        <Link className="btn" href={resultsUrl}>
          Choose two hospitals
        </Link>
      </div>
    );
  const cells: [string, (r: Result) => string][] = [
    ["Facility", (r) => r.name],
    [
      "Type / distance",
      (r) => r.type + " · " + r.km + " km · " + r.minutes + " min",
    ],
    ["Treatment", (r) => capability(r, req)],
    ["Bed status", (r) => bedStatus(r, req)],
    ["Coverage", (r) => schemeStatus(r, req)],
    [
      "Cashless",
      (r) =>
        req.coverage ? (r.report?.cashless ?? "Unknown") : "Not requested",
    ],
    ["Deposit", deposit],
    ["Source", (r) => (r.report ? "Simulated reply · " + time(r) : r.phase)],
  ];
  return (
    <>
      <Intro
        title="Compare the details that matter."
        tag="Compare  ·  Demo data"
        copy="Clinical suitability, timely access and verified information come first."
      />
      <div className="wrap stack">
        <table className="compare" aria-label="Hospital comparison">
          <tbody>
            {cells.map(([key, value], i) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                {rows.map((r) =>
                  i === 0 ? (
                    <th scope="col" key={r.id}>
                      {value(r)}
                    </th>
                  ) : (
                    <td key={r.id}>{value(r)}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="form-actions">
          {rows.map((r, i) => (
            <Link
              key={r.id}
              className={"btn " + (i ? "outline-btn" : "")}
              href={details(r)}
            >
              View {r.name}
            </Link>
          ))}
        </div>
        {rows.some((row) => row.report) && (
          <WhatsAppUpdate language={req.language} />
        )}
        <Link className="text-link" href={resultsUrl}>
          ← Change selection
        </Link>
      </div>
    </>
  );
}
function Detail({ search, live }: Props) {
  const [action, show] = useState("");
  const id = new URLSearchParams(window.location.search).get("id");
  const r = live.results.find((item) => item.id === id);
  if (!r)
    return (
      <div className="wrap">
        <Link className="btn" href={resultsUrl}>
          View available hospitals
        </Link>
      </div>
    );
  const req = search.request;
  return (
    <>
      <Intro
        tag="Hospital  ·  Demo record"
        title={r.name}
        copy={
          r.type +
          " · " +
          r.km +
          " km · " +
          r.minutes +
          " min · Illustrative record"
        }
      />
      <Workspace
        art="directions"
        title="Plan your next action."
        copy="Confirm information with the facility if safe. Never delay emergency care for SETU results."
      >
        <article className="card">
          <h3>Latest hospital response</h3>
          <p className="hint">
            {r.report
              ? "Simulated staff reply · " + time(r)
              : "Simulated enquiry · " + r.phase}
          </p>
          <Bed r={r} req={req} />
          <div>
            <p>
              Emergency department:{" "}
              {r.report?.emergency == null
                ? "Unknown"
                : r.report.emergency
                  ? "Accepting (reported)"
                  : "Not accepting (reported)"}
            </p>
            <p>{capability(r, req)}</p>
            <p>
              {req.coverage && req.coverage + " · "}
              {schemeStatus(r, req)}
            </p>
            {req.coverage && (
              <p>
                Cashless: {r.report?.cashless ?? "Unknown"} · Eligibility
                unverified
              </p>
            )}
            <p>
              {deposit(r)}
              {req.budget
                ? " · Preferred maximum ₹" +
                  Number(req.budget).toLocaleString("en-IN")
                : ""}
            </p>
          </div>
          {r.report && <p className="hint">{r.report.next}</p>}
        </article>
        <button className="btn" onClick={() => show("Call hospital")}>
          Call hospital
        </button>
        <button
          className="btn outline-btn"
          onClick={() => show("Get directions")}
        >
          Get directions
        </button>
        <Link href={resultsUrl} className="text-link">
          ← All results
        </Link>
        {action && (
          <Dialog title={action + " · Demo"} close={() => show("")}>
            <h3>{r.name}</h3>
            <p>
              {action === "Call hospital"
                ? "This facility is fictional. No phone call will be placed."
                : req.location +
                  " → " +
                  r.name +
                  " · " +
                  r.km +
                  " km · " +
                  r.minutes +
                  " min. This route is illustrative only. Please do not use it for navigation."}
            </p>
            <button className="btn" onClick={() => show("")}>
              Return to details
            </button>
          </Dialog>
        )}
      </Workspace>
    </>
  );
}
