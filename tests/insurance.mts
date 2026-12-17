import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parse } from "csv-parse/sync";
import {
  insurancePlans,
  lookupInsurance,
} from "../lib/discovery/insurance.mts";
import manifest from "../data/insurance/manifest.json" with { type: "json" };

test("every plan and source key survives compression without publishing contacts", () => {
  const archive = parse(readFileSync("research/insurance/facilities.csv"), {
    columns: true,
    bom: true,
  }) as Record<string, string>[];
  for (const row of archive) {
    assert.ok(!Object.hasOwn(row, "listed_phone"));
    assert.doesNotMatch(row.address, /\b(?:phone|mobile|tel)\s*:\s*\+?\d/i);
  }
  const keys = new Set(archive.map((r) => r.plan + "|" + r.match_key));
  assert.equal(keys.size, archive.length);
  assert.equal(manifest.inputRows, archive.length);
  assert.equal(insurancePlans.length, 7);
  for (const plan of manifest.plans) {
    const bytes = readFileSync("data/insurance/" + plan.file);
    assert.equal(bytes.length, plan.bytes);
    const entries = JSON.parse(gunzipSync(bytes).toString("utf8"));
    assert.equal(entries.length, plan.listed + plan.inactive + plan.review);
    const ids = new Set<string>();
    for (const r of entries) {
      assert.ok(Object.hasOwn(manifest.sources, r.source));
      assert.ok(!("listed_phone" in r));
      if (r.match_key) assert.ok(keys.delete(plan.plan + "|" + r.match_key));
      if (r.source_id) {
        assert.ok(!ids.has(r.source_id));
        ids.add(r.source_id);
      }
    }
  }
  assert.equal(keys.size, 0);
});
test("unselected coverage, unsupported plans and unlocated names never confirm or deny coverage", async () => {
  assert.equal((await lookupInsurance({ pin: "560103" })).status, "skipped");
  for (const q of [
    { plan: "Private insurance", pin: "560103" },
    { plan: "Activ One", name: "Cdr Hospital" },
    { plan: "CGHS", pin: "123" },
    { plan: "../../SS", pin: "560103" },
  ]) {
    const r = await lookupInsurance(q);
    assert.equal(r.status, "unknown");
    assert.equal(r.eligibility, "unverified");
    assert.deepEqual(r.candidates, []);
  }
});
test("plan-specific lookups preserve distinct records for shared match keys", async () => {
  const first = await lookupInsurance({
    plan: "Activ One",
    matchKey: "FF7DC9C80F3353E",
  });
  const second = await lookupInsurance({
    plan: "ReAssure 2.0 / 3.0",
    matchKey: "FF7DC9C80F3353E",
  });
  assert.equal(first.candidates[0].source.directory, "Aditya Birla");
  assert.equal(second.candidates[0].source.directory, "Niva Bupa");
  assert.notEqual(first.candidates[0].address, second.candidates[0].address);
});
test("PIN and geography constrain the candidates and preserve source details", async () => {
  const r = await lookupInsurance({
    plan: "activ one",
    pin: "560103",
    state: "Karnataka",
    area: "Bengaluru",
  });
  assert.equal(r.candidates.length, 6);
  assert.ok(
    r.candidates.every(
      (c) => c.pin === "560103" && c.source.eligibility === "Unverified",
    ),
  );
  const miss = await lookupInsurance({
    plan: "Activ One",
    pin: "560103",
    state: "Haryana",
  });
  assert.equal(miss.status, "unknown");
  const cghs = await lookupInsurance({
    plan: "CGHS",
    state: "Delhi",
    area: "Delhi NCR",
  });
  assert.ok(cghs.candidates.some((c) => c.service_notes));
});
test("PM-JAY includes the Bengaluru supplement and stays distinct from Bengaluru Rural", async () => {
  const q = { plan: "PM-JAY", state: "Karnataka", area: "Bangalore" };
  assert.equal((await lookupInsurance(q)).candidates.length, 323);
  assert.equal(
    (await lookupInsurance({ ...q, area: "BENGALURU RURAL" })).status,
    "unknown",
  );
  const one = await lookupInsurance({ ...q, name: "ASTER RV HOSPITAL" });
  assert.equal(one.candidates[0].source_id, "HOSP29P123768");
  assert.equal(
    (
      await lookupInsurance({
        plan: "Ayushman Bharat PM-JAY",
        state: "Haryana",
        area: "Ambala",
      })
    ).status,
    "candidates",
  );
});
test("inactive and review-only West Bengal codes cannot give positive directory evidence", async () => {
  const plan = "Swasthya Sathi";
  for (const sourceId of ["192000011", "190401320"])
    assert.equal((await lookupInsurance({ plan, sourceId })).status, "unknown");
  const r = await lookupInsurance({
    plan,
    area: "Kolkata",
    state: "West Bengal",
  });
  assert.equal(r.candidates.length, 189);
  assert.ok(
    r.candidates.every(
      (x) =>
        x.status === "listed" && x.source.url.includes("swasthyasathi.gov.in"),
    ),
  );
});
