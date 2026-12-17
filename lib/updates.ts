import type { Snapshot, Result } from "./demo";

export type Update = {
  source: "demo";
  start: number;
  at: number;
  snapshot: Snapshot;
};

function validRow(row: Result, start: number, at: number) {
  if (
    !row ||
    typeof row.id !== "string" ||
    typeof row.name !== "string" ||
    typeof row.type !== "string" ||
    !Number.isFinite(row.km) ||
    !Number.isFinite(row.minutes)
  )
    return false;
  if (row.phase !== "Response received")
    return (
      !row.report &&
      !row.reportedAt &&
      [
        "Waiting",
        "Calling",
        "Collecting information",
        "Unanswered",
        "Cancelled",
      ].includes(row.phase)
    );
  const report = row.report;
  return (
    report &&
    row.reportedAt &&
    row.reportedAt >= start &&
    row.reportedAt <= at &&
    [
      report.emergency,
      report.capability,
      report.available,
      report.scheme,
    ].every((x) => x === null || typeof x === "boolean") &&
    (report.deposit === null || Number.isFinite(report.deposit)) &&
    ["Possible", "Pending", "Unknown", "Not applicable"].includes(
      report.cashless,
    ) &&
    typeof report.next === "string"
  );
}
export async function getDemoUpdate(
  scenario: string,
  signal: AbortSignal,
  start?: number,
  stop?: number,
): Promise<Update> {
  const url = new URL(
    "/.netlify/functions/demo-events",
    window.location.origin,
  );
  url.searchParams.set("scenario", scenario);
  if (start !== undefined) url.searchParams.set("start", String(start));
  if (stop !== undefined) url.searchParams.set("stop", String(stop));
  // Next dev does not run Netlify Functions. Only the local dev build
  // executes the same handler in process. Never substitute results on error.
  const response =
    process.env.NODE_ENV === "development"
      ? (await import("../netlify/functions/demo-events.mts")).default(
          new Request(url),
        )
      : await fetch(url, {
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        });
  if (!response.ok) throw new Error("Demo update unavailable");
  const event: Update = await response.json();
  const s = event?.snapshot;
  if (
    event?.source !== "demo" ||
    !s ||
    !Number.isSafeInteger(event.start) ||
    !Number.isSafeInteger(event.at) ||
    (start !== undefined && start !== event.start) ||
    event.at < event.start ||
    (stop !== undefined && (event.at !== stop || !s.done)) ||
    ![s.found, s.replies, s.started].every(
      (x) => Number.isSafeInteger(x) && x >= 0,
    ) ||
    typeof s.done !== "boolean" ||
    !Array.isArray(s.results) ||
    s.results.length > s.found ||
    s.started > s.results.length ||
    !s.results.every((r) => validRow(r, event.start, event.at)) ||
    s.replies !== s.results.filter((r) => r.report).length ||
    s.replies > s.started ||
    new Set(s.results.map((r) => r.id)).size !== s.results.length
  )
    throw new Error("Invalid demo update");
  return event;
}

export const scenarioFor = (location: string) =>
  /kolkata|west bengal/i.test(location) ? "2" : "1";
