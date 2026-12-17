// Server-only reference data. Directory candidates never establish acceptance.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import manifest from "../../data/insurance/manifest.json" with { type: "json" };

const unzip = promisify(gunzip);
export const insurancePlans = manifest.plans.map((p) => p.plan);
type Source = keyof typeof manifest.sources;
type Entry = {
  name: string;
  state: string;
  area: string;
  pin: string;
  address: string;
  ownership: string;
  match_key: string;
  source_id: string;
  source: Source;
  also_in?: Source;
  service_notes: string;
  status: "listed" | "inactive" | "review";
  reason?: string;
};
export type InsuranceQuery = {
  plan?: string;
  state?: string;
  area?: string;
  pin?: string;
  name?: string;
  sourceId?: string;
  matchKey?: string;
};
const normalize = (s = "") =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
export function areaKey(area?: string) {
  const value = normalize(area).replace(/^bangalore\b/, "bengaluru");
  return value === "bengaluru urban" ? "bengaluru" : value;
}
function planKey(plan: string) {
  const key = normalize(plan);
  if (["pmjay", "pm jay", "ayushman bharat"].includes(key))
    return "ayushman bharat pm jay";
  if (key === "swastha sathi") return "swasthya sathi";
  return key;
}
function index(entries: Entry[]) {
  const byPin = new Map<string, Entry[]>();
  const byArea = new Map<string, Entry[]>();
  const byId = new Map<string, Entry>();
  const byKey = new Map<string, Entry>();
  function add(map: Map<string, Entry[]>, key: string, row: Entry) {
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  for (const r of entries) {
    if (r.source_id) byId.set(r.source_id, r);
    if (r.match_key) byKey.set(r.match_key, r);
    add(byPin, r.pin, r);
    add(byArea, areaKey(r.area), r);
  }
  return { byPin, byArea, byId, byKey, entries };
}

// Directory-only discovery needs the union of all plans, including when coverage is skipped.
export async function directoryEntries() {
  return Promise.all(
    manifest.plans.map(async ({ plan, file }) => ({
      plan,
      entries: (await getIndex(file)).entries
        .filter((row) => row.status === "listed")
        .map(candidate),
    })),
  );
}

const cache = new Map<string, Promise<ReturnType<typeof index>>>();
function getIndex(file: string) {
  // File names only come from the build manifest. Share concurrent cold loads.
  const existing = cache.get(file);
  if (existing) return existing;
  const loading = readFile(join(process.cwd(), "data", "insurance", file))
    .then((bytes) => unzip(bytes))
    .then((bytes) => index(JSON.parse(bytes.toString("utf8"))))
    .catch((error) => {
      cache.delete(file);
      throw error;
    });
  cache.set(file, loading);
  return loading;
}

function candidate(row: Entry) {
  const { source, also_in, ...fields } = row;
  return {
    ...fields,
    source: manifest.sources[source],
    additionalSource: also_in ? manifest.sources[also_in] : undefined,
  };
}
export type DirectoryCandidate = ReturnType<typeof candidate>;
type Result = {
  status: "skipped" | "unknown" | "candidates" | "unavailable";
  eligibility: "unverified";
  candidates: DirectoryCandidate[];
};

// Exact directory keys or geography narrow the list. A branch must still be
// checked before attaching the evidence to a nearby hospital.
export async function lookupInsurance(q: InsuranceQuery): Promise<Result> {
  const empty = (status: Result["status"]): Result => ({
    status,
    eligibility: "unverified",
    candidates: [],
  });
  if (!q.plan?.trim()) return empty("skipped");
  const plan = manifest.plans.find(
    (p) => normalize(p.plan) === planKey(q.plan!),
  );
  const pin = q.pin?.trim();
  const area = areaKey(q.area);
  const state = normalize(q.state);
  const name = normalize(q.name);
  const id = q.sourceId?.trim();
  const key = q.matchKey?.trim();
  if (
    !plan ||
    (pin && !/^[1-9]\d{5}$/.test(pin)) ||
    !(id || key || pin || (area && state))
  )
    return empty("unknown");
  try {
    const idx = await getIndex(plan.file);
    const rows = new Set<Entry>();
    if (id || key) {
      const row = id ? idx.byId.get(id) : idx.byKey.get(key!);
      if (row) rows.add(row);
    } else {
      if (pin) for (const r of idx.byPin.get(pin) ?? []) rows.add(r);
      if (area && state)
        for (const r of idx.byArea.get(area) ?? []) {
          if (!pin || !r.pin) rows.add(r);
        }
    }
    const candidates = Array.from(rows)
      .filter(
        (r) =>
          r.status === "listed" &&
          (!id || r.source_id === id) &&
          (!key || r.match_key === key) &&
          (!state || normalize(r.state) === state) &&
          (!pin || !r.pin || r.pin === pin) &&
          (!area || areaKey(r.area) === area) &&
          (!name || normalize(r.name) === name),
      )
      .map(candidate);
    return candidates.length
      ? { status: "candidates", eligibility: "unverified", candidates }
      : empty("unknown");
  } catch {
    // Discovery can still offer nearby options without insurance evidence.
    return empty("unavailable");
  }
}
