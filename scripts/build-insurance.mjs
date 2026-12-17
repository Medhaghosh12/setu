import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import assert from "node:assert/strict";

const archive = "research/insurance";
const output = "data/insurance";
const pm = "Ayushman Bharat PM-JAY";
const ss = "Swasthya Sathi";
const csv = (path) =>
  parse(readFileSync(path), {
    columns: true,
    bom: true,
    skip_empty_lines: true,
    trim: true,
  });
const json = (obj) => JSON.stringify(obj, null, 2) + "\n";
const sourcePath = process.argv[2];

// Keep a lossless plan-to-facility relationship. A match key alone can occur under multiple plans.
function trimSource(path) {
  const input = csv(path);
  const sources = {};
  const rows = input.map((r, i) => {
    const plan = r["Plan to check"];
    assert(
      plan &&
        r.Facility &&
        r.Directory &&
        r["Match key"] &&
        r["City / district / area"],
      "Missing required field on record " + (i + 1),
    );
    assert.equal(
      r["Current eligibility"],
      "Unverified",
      "Unexpected eligibility value, review before importing",
    );
    assert(!r.PIN || /^[1-9]\d{5}$/.test(r.PIN));
    assert(!r["Listed contact"] || /^\d{10}$/.test(r["Listed contact"]));
    const url = r["Source URL"];
    assert.equal(new URL(url).protocol, "https:");
    const meta = {
      directory: r.Directory,
      date: r["Source date"],
      url,
      eligibility: r["Current eligibility"],
    };
    const key = createHash("sha256")
      .update(JSON.stringify(meta))
      .digest("hex")
      .slice(0, 12);
    if (sources[key]) assert.deepEqual(sources[key], meta);
    sources[key] = meta;
    return {
      plan,
      match_key: r["Match key"],
      name: r.Facility,
      state: r["State / UT"],
      area: r["City / district / area"],
      pin: r.PIN,
      address: r.Address,
      ownership: r.Ownership,
      source_id: r["Source ID / ref"],
      source: key,
      listed_phone: r["Listed contact"],
      service_notes: r["Listed services"],
    };
  });
  assert(rows.length > 0);
  return { rows, sources };
}
const { rows, sources } = sourcePath
  ? trimSource(sourcePath)
  : {
      rows: csv(archive + "/facilities.csv"),
      sources: JSON.parse(readFileSync(archive + "/sources.json", "utf8")),
    };
// Keep the original contact-bearing archive local. Some sources also append
// labelled phone numbers to the address field.
const facilities = rows.map(({ listed_phone, ...row }) => ({
  ...row,
  address: row.address.replace(/\s+\b(?:phone|mobile|tel)\s*:\s*\+?\d.*$/i, ""),
}));
const plans = new Map();
const recordsFor = (plan) => {
  if (!plans.has(plan)) plans.set(plan, new Map());
  return plans.get(plan);
};
const metadata = { ...sources };
for (const row of facilities) {
  const { plan, ...entry } = row;
  assert.equal(metadata[entry.source]?.eligibility, "Unverified");
  const records = recordsFor(plan);
  const key = entry.source_id || entry.match_key;
  assert(key && !records.has(key), "Duplicate within plan " + plan + " " + key);
  // The undated third-party Swasthya Sathi list needs a current official match.
  records.set(key, { ...entry, status: plan === ss ? "review" : "listed" });
}

// Government lists win on identical scheme IDs. Never transfer a name, address
// or contact from an older record to an official entry based on name similarity.
function official(plan, r, source, directory, entry) {
  const records = recordsFor(plan);
  const previous = records.get(entry.source_id);
  assert(
    !previous || sources[previous.source],
    "Overlapping official IDs " + entry.source_id,
  );
  const meta = {
    directory,
    retrieved: r.retrieved_on,
    url: r.source,
    eligibility: "Unverified",
  };
  if (metadata[source]) assert.deepEqual(metadata[source], meta);
  metadata[source] = meta;
  records.set(entry.source_id, {
    ...entry,
    match_key: previous?.match_key || "",
    source,
    ...(previous ? { also_in: previous.source } : {}),
    service_notes: "",
  });
}
for (const status of ["active", "inactive"]) {
  for (const r of csv("research/swasthya-sathi/" + status + ".csv")) {
    assert.equal(r.directory_list, status);
    official(ss, r, "ss-" + status, ss, {
      source_id: r.hospital_code,
      name: r.hospital_name,
      state: "West Bengal",
      area: r.district,
      pin: "",
      address: r.address_from_matching_export,
      ownership: r.facility_type,
      status: status === "active" ? "listed" : "inactive",
      reason: r.reported_inactive_status,
    });
  }
}
for (const r of csv("research/pmjay-bengaluru-urban/facilities.csv")) {
  official(pm, r, "nha-bengaluru", "PM-JAY", {
    source_id: r.facility_id,
    name: r.facility_name,
    state: "Karnataka",
    area: r.district_filter,
    address: r.address,
    pin: "",
    ownership: r.ownership,
    status: "listed",
  });
}
for (const r of csv("research/pmjay-700107-private-sample.csv")) {
  official(pm, r, "nha-kolkata-sample", "PM-JAY", {
    source_id: r.facility_id,
    name: r.facility_name,
    state: "West Bengal",
    area: "Kolkata",
    address: r.one_listed_address,
    pin: r.query_pin,
    ownership: r.view,
    status: "listed",
  });
}

const manifest = {
  version: 1,
  inputRows: rows.length,
  plans: [],
  sources: metadata,
};
const files = new Map();
for (const [plan, records] of plans) {
  const entries = [...records.values()];
  const file = plan.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".json.gz";
  assert(!files.has(file));
  const bytes = gzipSync(JSON.stringify(entries), { level: 9 });
  files.set(file, bytes);
  const count = (status) => entries.filter((r) => r.status === status).length;
  manifest.plans.push({
    plan,
    file,
    sourceRows: rows.filter((r) => r.plan === plan).length,
    listed: count("listed"),
    inactive: count("inactive"),
    review: count("review"),
    bytes: bytes.length,
  });
}
if (sourcePath) {
  mkdirSync(archive, { recursive: true });
  writeFileSync(
    archive + "/directory.csv",
    stringify(rows, { header: true, bom: true, escape_formulas: true }),
  );
  writeFileSync(archive + "/sources.json", json(sources));
  writeFileSync(
    archive + "/facilities.csv",
    stringify(facilities, { header: true, bom: true, escape_formulas: true }),
  );
}
mkdirSync(output, { recursive: true });
for (const [file, bytes] of files) writeFileSync(output + "/" + file, bytes);
writeFileSync(output + "/manifest.json", json(manifest));
console.table(manifest.plans);
console.log(
  "Total lookup bytes",
  [...files.values()].reduce(
    (n, b) => n + b.length,
    Buffer.byteLength(json(manifest)),
  ),
);
