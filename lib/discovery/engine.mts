import { localFacilities, attachEvidence } from "./directory.mts";
import type { googleProvider } from "./google.mts";
import { plans, type Discovery, type Facility, type Query } from "./types.ts";

export function eligible(row: Facility, q: Query) {
  const selected = q.preference.split("|");
  if (
    !selected.some((x) =>
      ["Government", "Charitable", "Private", "Nursing homes"].includes(x),
    )
  )
    return true;
  return selected.includes(row.owner);
}
function preference(row: Facility, q: Query) {
  return (
    Number(!!row.evidence) * 2 +
    Number(!!row.owner && q.preference.startsWith(row.owner))
  );
}
// The request form has no dental, eye, fertility or diagnostic-only pathway.
// Use conservative name exclusions for both sources, before capping the list.
function candidate(row: Facility) {
  return (
    /\b(multi[ -]?special(?:i)?ty|general hospital|medical college)\b/i.test(
      row.name,
    ) ||
    !/\b(eye|dental|fertility|optical|dialysis|skin|cataract|vision|ophthalmology|diagnostics?|ivf)\b/i.test(
      row.name,
    )
  );
}
// This is a directory text filter, never a claim of clinical capability.
function category(row: Facility) {
  if (/\b(motherhood|kids clinic|maternity|cancer|oncology)\b/i.test(row.name))
    return 2;
  if (row.scope === "nearby") return 0;
  return /\b(hospitals?|medical college|multispeciality|multispecialty)\b/i.test(
    row.name,
  )
    ? 0
    : 1;
}
export function rankFacilities(rows: Facility[], q: Query) {
  if (q.expanded)
    return [...rows].sort(
      (a, b) =>
        (a.distanceM ?? Number.MAX_SAFE_INTEGER) -
          (b.distanceM ?? Number.MAX_SAFE_INTEGER) ||
        (a.durationSec ?? Number.MAX_SAFE_INTEGER) -
          (b.durationSec ?? Number.MAX_SAFE_INTEGER) ||
        a.name.localeCompare(b.name),
    );
  // Treat arrival times in the same five-minute window as comparable.
  // No route, bed, specialty, eligibility or cost is assumed.
  function timeGroup(row: Facility) {
    return row.durationSec === undefined
      ? Number.MAX_SAFE_INTEGER
      : Math.floor(row.durationSec / 300);
  }
  return rows
    .map((row, index) => ({ row, index }))
    .sort(
      ({ row: a, index: i }, { row: b, index: j }) =>
        Number(a.scope === "area") - Number(b.scope === "area") ||
        timeGroup(a) - timeGroup(b) ||
        category(a) - category(b) ||
        preference(b, q) - preference(a, q) ||
        (a.durationSec ?? 0) - (b.durationSec ?? 0) ||
        (a.distanceM ?? 0) - (b.distanceM ?? 0) ||
        (a.scope === "nearby"
          ? i - j
          : a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id)),
    )
    .map((x) => x.row);
}
export async function discover(
  q: Query,
  provider?: ReturnType<typeof googleProvider>,
): Promise<Discovery> {
  if (!provider) {
    const rows = (await localFacilities(q))
      .filter(candidate)
      .filter((row) => eligible(row, q));
    const local = rows.filter((r) => r.scope !== "area");
    const pool = local.length ? local : rows;
    return {
      source: "directory",
      location: q.location,
      plan: q.plan,
      found: pool.length,
      results: rankFacilities(pool, q).slice(0, q.expanded ? 2000 : 5),
    };
  }
  const { origin, label } = await provider.resolve(q.location);
  const found = new Map<
    string,
    Awaited<ReturnType<typeof provider.nearby>>[number]
  >();
  let partial = false;
  for (const radius of q.radiusM ? [q.radiusM] : [7500, 25000]) {
    try {
      for (const place of await provider.nearby(origin, radius))
        if (candidate(place) && !found.has(place.id))
          found.set(place.id, place);
    } catch (error) {
      if (!found.size) throw error;
      partial = true;
      break;
    }
    if (
      found.size >= 5 &&
      !q.preference
        .split("|")
        .some((x) =>
          ["Government", "Charitable", "Private", "Nursing homes"].includes(x),
        )
    )
      break;
  }
  const rows = Array.from(found.values()).slice(0, q.expanded ? 40 : 20);
  let directoryIssue = false,
    routeIssue = false;
  if (rows.length) {
    await Promise.all([
      provider.route(origin, rows).catch(() => {
        routeIssue = true;
      }),
      Promise.allSettled(
        rows.map(async (row) => {
          await attachEvidence(row, row.state, q.plan);
          if (
            !row.owner &&
            q.preference
              .split("|")
              .some((x) =>
                [
                  "Government",
                  "Charitable",
                  "Private",
                  "Nursing homes",
                ].includes(x),
              )
          ) {
            for (const plan of plans) {
              const candidate = { ...row };
              await attachEvidence(candidate, row.state, plan);
              if (candidate.owner) {
                row.owner = candidate.owner;
                break;
              }
            }
          }
        }),
      ).then((out) => {
        directoryIssue = out.some((x) => x.status === "rejected");
      }),
    ]);
    routeIssue ||= rows.some((r) => r.durationSec === undefined);
  }
  return {
    source: "google",
    categoryUnconfirmed: !!q.preference && rows.some((row) => !row.owner),
    location: label,
    plan: q.plan,
    found: rows.filter((row) => eligible(row, q)).length,
    results: rankFacilities(
      rows.filter((row) => eligible(row, q)),
      q,
    ).slice(0, q.expanded ? 2000 : 5),
    partial,
    routeIssue,
    directoryIssue,
  };
}
