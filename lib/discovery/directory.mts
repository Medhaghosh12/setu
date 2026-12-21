import { createHash } from "node:crypto";
import {
  areaKey,
  directoryEntries,
  lookupInsurance,
  type DirectoryCandidate,
} from "./insurance.mts";
import {
  coordinates,
  SearchFailure,
  type Evidence,
  type Facility,
  type Query,
} from "./types.ts";

function evidence(r: DirectoryCandidate): Evidence {
  return {
    directory: r.source.directory,
    date: "retrieved" in r.source ? r.source.retrieved : r.source.date,
    url: r.source.url,
    reference: r.source_id,
    notes: r.service_notes,
  };
}
const fold = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();
function branchName(s: string) {
  return fold(s)
    .replace(/\ba unit of\b/g, "")
    .replace(/\bmulti special(ity|ty)\b/g, "multispeciality")
    .replace(/\b(?:pvt|private|ltd|limited)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
function owner(s: string) {
  if (/^(public|government)$/i.test(s)) return "Government";
  if (/^private$/i.test(s)) return "Private";
  if (/charitable|charity|trust/i.test(s)) return "Charitable";
  if (/nursing home/i.test(s)) return "Nursing homes";
  return "";
}

// Some directory records repeat the street or add different landmarks.
// Compare the complete leading building number and three street tokens.
function streetKey(address: string) {
  const normalized = fold(address)
    .replace(/^(?:(?:sy|survey) )?no /, "")
    .replace(/\brd\b/g, "road");
  const tokens = normalized.split(" ");
  if (!/^\d+[a-z]?$/.test(tokens[0])) return "";
  const words: string[] = [];
  const prefix: string[] = [];
  for (const token of tokens) {
    prefix.push(token);
    if (/^\p{L}{2,}$/u.test(token) && token !== "and") words.push(token);
    if (words.length === 3) break;
  }
  return words.length === 3 && words.join("").length >= 10
    ? prefix.join(" ")
    : "";
}
function tradingName(name: string) {
  // Strip only a trailing legal operator, preserving branch/locality labels.
  return branchName(
    name.replace(/\([^()]*\b(?:ltd|limited)\.?\s*\)\s*$/i, ""),
  ).replace(/ hospitals?$/, "");
}

// Never use a name alone. An abbreviated trading name requires both a matching
// PIN and numbered street. Without a PIN require an exact name in the district.
export async function attachEvidence(
  place: Facility,
  state: string,
  plan: string,
) {
  if (!plan) return;
  const lookup = await lookupInsurance({
    plan,
    state,
    pin: place.pin,
    area: place.pin ? undefined : place.area,
  });
  if (lookup.status === "unavailable") throw new SearchFailure("directory");
  const rows = lookup.candidates.filter(
    (r) => branchName(r.name) === branchName(place.name),
  );
  const street = streetKey(place.address);
  const addressMatch = (r: DirectoryCandidate) =>
    (fold(r.address).length >= 12 && fold(r.address) === fold(place.address)) ||
    (!!street && streetKey(r.address) === street);
  let match =
    rows.length === 1 && place.pin && rows[0].pin === place.pin
      ? rows[0]
      : undefined;
  if (!match && state && place.pin && street) {
    const name = tradingName(place.name);
    const exact = lookup.candidates.filter(
      (r) =>
        r.pin === place.pin &&
        name.length >= 8 &&
        name.includes(" ") &&
        tradingName(r.name) === name &&
        streetKey(r.address) === street,
    );
    if (exact.length === 1) match = exact[0];
  }
  if (!match && state && place.area) {
    const local = await lookupInsurance({ plan, state, area: place.area });
    if (local.status === "unavailable") throw new SearchFailure("directory");
    const exact = local.candidates.filter(
      (r) =>
        branchName(r.name) === branchName(place.name) &&
        (!r.pin || r.pin === place.pin) &&
        addressMatch(r),
    );
    if (exact.length === 1) match = exact[0];
  }
  if (match) {
    place.evidence = evidence(match);
    place.owner = owner(match.ownership);
  }
}

type RecordRow = DirectoryCandidate & {
  plan: string;
  city: string;
  street: string;
  region: string;
};
function add(map: Map<string, RecordRow[]>, key: string, r: RecordRow) {
  if (!key) return;
  const list = map.get(key);
  if (list) list.push(r);
  else map.set(key, [r]);
}
async function build() {
  const cities = new Map<string, RecordRow[]>(),
    pins = new Map<string, RecordRow[]>();
  const suggestions = new Set<string>();
  for (const { plan, entries } of await directoryEntries()) {
    for (const row of entries) {
      const city = areaKey(row.area);
      const entry = {
        ...row,
        plan,
        city,
        street: fold(row.address),
        region: fold(row.state),
      };
      add(cities, city, entry);
      add(pins, row.pin, entry);
      if (row.area && row.state)
        suggestions.add(
          (city === "bengaluru" ? "Bengaluru" : row.area) + ", " + row.state,
        );
    }
  }
  return { cities, pins, suggestions: Array.from(suggestions).sort() };
}
let pending: ReturnType<typeof build> | undefined;
function getDirectory() {
  return (pending ??= build().catch((e) => {
    pending = undefined;
    throw e;
  }));
}

export async function suggestDirectory(input: string) {
  const { pins, suggestions } = await getDirectory();
  if (/^\d+$/.test(input))
    return Array.from(pins.keys())
      .filter((k) => k.startsWith(input))
      .sort()
      .slice(0, 5)
      .map((k) => k + ", " + pins.get(k)![0].area);
  return suggestions
    .filter((s) => areaKey(s).startsWith(areaKey(input)))
    .slice(0, 5);
}
function locationParts(location: string) {
  return location
    .split(/[,;\n]/)
    .map((s) => areaKey(s))
    .filter(Boolean)
    .filter((v) => v !== "india");
}
const hasWords = (s: string, t: string) =>
  (" " + s + " ").includes(" " + t + " ");
function directoryKey(row: RecordRow) {
  return [
    branchName(row.name),
    row.city,
    row.region,
    row.pin,
    row.street || row.source_id,
  ].join("|");
}
export async function localFacilities(q: Query) {
  if (coordinates(q.location)) throw new SearchFailure("address_required");
  const { cities, pins } = await getDirectory();
  const postal = q.location.match(/\b[1-9]\d{5}\b/g);
  if (postal && postal.length !== 1) throw new SearchFailure("ambiguous");
  const pin = postal?.[0];
  const parts = locationParts(q.location.replace(/\b\d{6}\b/g, ""));
  let rows: RecordRow[] = [];
  let locality = "";
  if (pin) {
    rows = pins.get(pin) ?? [];
    // A contradictory city and PIN must not silently relocate a search.
    if (
      rows.length &&
      parts.some(
        (part) =>
          cities.has(part) &&
          !rows.some((r) => r.city === part || hasWords(r.street, part)),
      )
    )
      throw new SearchFailure("ambiguous");
  } else {
    const text = parts.join(" ");
    const city = [...cities.keys()]
      .filter((k) => hasWords(text, k))
      .sort((a, b) => b.length - a.length)[0];
    if (!city) return [];
    const all = cities.get(city)!;
    const regions = new Set(all.map((r) => r.region).filter(Boolean));
    const stated = [...regions].find((v) => hasWords(text, v));
    if (!stated && regions.size > 1) throw new SearchFailure("ambiguous");
    rows = all.filter((r) => !stated || r.region === stated);
    locality = (" " + text + " ")
      .replace(" " + city + " ", " ")
      .replace(stated ? " " + stated + " " : "  ", " ")
      .trim();
    if (locality && !rows.some((r) => hasWords(r.street, locality))) return [];
  }
  const groups = new Map<string, Facility>();
  for (const row of rows) {
    if (
      /^\d+(?:st|nd|rd|th)?[ /-]|^(?:uphc|phc|ufwc|primary health cent(?:er|re))\b/i.test(
        row.name,
      )
    )
      continue;
    const key = directoryKey(row);
    const scope = pin
      ? "pin"
      : locality && hasWords(row.street, locality)
        ? "locality"
        : "area";
    const current = groups.get(key);
    if (current) {
      if (row.plan === q.plan) {
        current.evidence = evidence(row);
        current.listing = current.evidence;
      }
      if (scope === "locality") current.scope = scope;
      continue;
    }
    groups.set(key, {
      id: createHash("sha256").update(key).digest("hex").slice(0, 20),
      name: row.name,
      address: row.address || [row.area, row.state].filter(Boolean).join(", "),
      area: row.area,
      pin: row.pin,
      owner: owner(row.ownership),
      scope,
      listing: evidence(row),
      evidence: row.plan === q.plan ? evidence(row) : undefined,
    });
  }
  // Choose a single representative for repeated listings in a locality.
  // Never copy another listing's plan status to a distinct address.
  const distinct = new Map<string, Facility>();
  const repeatedAddress = new Map<string, string>();
  for (const r of groups.values()) {
    const label =
      branchName(r.name).split(" ").sort().join(" ") +
      "|" +
      areaKey(r.area) +
      "|";
    const number = r.address.match(/^(?:no\.?\s*)?(\d+\/\d+\/\d+)/i)?.[1];
    const addressKey =
      number && branchName(r.name).length > 18 ? label + number : "";
    const key =
      (addressKey && repeatedAddress.get(addressKey)) ||
      label + (r.pin || r.address);
    if (addressKey) repeatedAddress.set(addressKey, key);
    const current = distinct.get(key);
    if (
      !current ||
      (current.scope === "area" && r.scope !== "area") ||
      (current.scope === r.scope && !current.evidence && r.evidence)
    )
      distinct.set(key, r);
  }
  return [...distinct.values()];
}
