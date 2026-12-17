import test from "node:test";
import assert from "node:assert/strict";
import { discover, rankFacilities } from "../lib/discovery/engine.mts";
import { googleProvider } from "../lib/discovery/google.mts";
import {
  attachEvidence,
  suggestDirectory,
} from "../lib/discovery/directory.mts";
import type { Facility } from "../lib/discovery/types.ts";
import endpoint from "../netlify/functions/discovery.mts";
import { insurancePlans } from "../lib/discovery/insurance.mts";
import { plans } from "../lib/discovery/types.ts";

const input = { location: "560103", plan: "Activ One", preference: "" };
const q = { ...input, plan: "" };
const location = { latitude: 12.93, longitude: 77.67 };
const branch = (id: string): Facility => ({
  id,
  name: "Fixture " + id,
  pin: "560103",
  area: "Bengaluru",
  address: "Fixture address",
  scope: "nearby",
  owner: "",
  coordinates: location,
});
const resolve = async () => ({ origin: location, label: "Test location" });
function mock() {
  return {
    resolve,
    suggest: async () => [],
    nearby: async () =>
      ["a", "b", "b", "c", "d", "e", "f"].map((id) => ({
        ...branch(id),
        state: "Karnataka",
      })),
    route: async () => {},
  };
}
test("plan catalogue stays in sync with the saved directories", () => {
  assert.deepEqual([...plans].sort(), [...insurancePlans].sort());
});
test("directory discovery is deterministic, capped, and optional coverage never removes alternatives", async () => {
  const a = await discover(q);
  assert.equal(a.source, "directory");
  assert.equal(a.results.length, 4);
  assert.ok(a.results.every((row) => !/\beye\b/i.test(row.name)));
  assert.ok(
    a.results.every(
      (r) =>
        !r.evidence && !r.distanceM && !r.durationSec && r.pin === q.location,
    ),
  );
  assert.deepEqual(a, await discover(q));
  const missing = await discover({ ...q, plan: "CGHS" });
  assert.deepEqual(missing.results, a.results);
  const matches = await discover(input);
  assert.ok(
    matches.results.some((r) => r.evidence?.directory === "Aditya Birla"),
  );
  assert.ok(matches.results.every((r) => !r.phone));
  assert.equal(
    new Set(matches.results.map((r) => r.id)).size,
    matches.results.length,
  );
  assert.equal((await discover({ ...q, location: "xxxxx" })).found, 0);
});
test("a remote request searches the patient's district and keeps evidence distinct", async () => {
  const r = await discover({
    ...q,
    location: "Kolkata, West Bengal",
    plan: "Swasthya Sathi",
  });
  assert.ok(
    r.results.length === 5 &&
      r.results.every(
        (v) => v.evidence?.directory === "Swasthya Sathi" && v.scope === "area",
      ),
  );
  assert.deepEqual(
    (await discover({ ...q, location: "Bangalore" })).results,
    (await discover({ ...q, location: "Bengaluru Urban" })).results,
  );
  assert.ok(
    (await suggestDirectory("56010")).some((s) => s.startsWith("560103")),
  );
  await assert.rejects(
    discover({ ...q, location: "12.93, 77.67" }),
    /address_required/,
  );
  await assert.rejects(
    discover({ ...q, location: "Mumbai, 560103" }),
    /ambiguous/,
  );
});
test("a plan listing cannot be attached on a similar name or the wrong PIN", async () => {
  const a = branch("1");
  a.name = "Nelivigi Multispeciality Hospital";
  await attachEvidence(a, "Karnataka", "Activ One");
  assert.ok(a.evidence);
  const b = { ...a, evidence: undefined, pin: "111111" };
  await attachEvidence(b, "Karnataka", "Activ One");
  assert.equal(b.evidence, undefined);
  const c = { ...a, evidence: undefined, name: "Nelivigi" };
  await attachEvidence(c, "Karnataka", "Activ One");
  assert.equal(c.evidence, undefined);
});
test("trading names require a shared numbered address and PIN, repeated streets still require an exact name", async () => {
  const sakra = {
    ...branch("sakra"),
    name: "Sakra World Hospital",
    address: "SY NO 52/2 & 52/3, Devarabeesanahalli, Varthur Hobli Opp Intel",
  };
  const wrongNumber = {
    ...sakra,
    address: sakra.address.replace("52/3", "52/4"),
  };
  const wrongPin = { ...sakra, pin: "560104" };
  for (const place of [sakra, wrongNumber, wrongPin])
    await attachEvidence(place, "Karnataka", "Activ One");
  assert.equal(sakra.evidence?.directory, "Aditya Birla");
  assert.equal(wrongNumber.evidence, undefined);
  assert.equal(wrongPin.evidence, undefined);
  const college = {
    ...branch("college"),
    name: "R G Kar Medical College & Hospital",
    pin: "700004",
    area: "Kolkata",
    address:
      "1, Khudiram Bose Sarani, Bidhan Sarani, Kolkata, West Bengal 700004",
  };
  const similar = {
    ...college,
    name: "R G Kar Medical College & Hospital Annex",
  };
  const other = { ...college, address: "2, Khudiram Bose Sarani, Kolkata" };
  for (const place of [college, similar, other])
    await attachEvidence(place, "West Bengal", "Swasthya Sathi");
  assert.equal(college.evidence?.directory, "Swasthya Sathi");
  assert.equal(similar.evidence, undefined);
  assert.equal(other.evidence, undefined);
});
test("routing order wins across time windows, route failures sort last, and preferences break ties", () => {
  const order = rankFacilities(
    [
      { ...branch("missing"), owner: "Private" },
      { ...branch("slow"), durationSec: 900, owner: "Private" },
      { ...branch("near"), durationSec: 197 },
      { ...branch("fast"), durationSec: 217, owner: "Private" },
    ],
    { ...q, preference: "Private first" },
  );
  assert.deepEqual(
    order.map((r) => r.id),
    ["fast", "near", "slow", "missing"],
  );
});
test("provider duplicates, failed routing, empty results and provider errors remain separate", async () => {
  const d = await discover(q, {
    ...mock(),
    route: async () => {
      throw Error();
    },
  });
  assert.equal(d.found, 6);
  assert.equal(d.results.length, 5);
  assert.equal(d.routeIssue, true);
  assert.ok(d.results.every((r) => r.durationSec === undefined));
  const partial = await discover(q, {
    ...mock(),
    nearby: async (_, radius) => {
      if (radius > 7500) throw Error("failed expansion");
      return [
        { ...branch("a"), state: "Karnataka" },
        { ...branch("b"), name: "Fixture Eye Hospital", state: "Karnataka" },
      ];
    },
  });
  assert.equal(partial.partial, true);
  assert.deepEqual(
    partial.results.map((r) => r.id),
    ["a"],
  );
  const radii: number[] = [];
  const empty = await discover(q, {
    ...mock(),
    nearby: async (_, radius) => {
      radii.push(radius);
      return [];
    },
  });
  assert.deepEqual(radii, [7500, 25000]);
  assert.deepEqual(empty.results, []);
  await assert.rejects(
    discover(q, {
      ...mock(),
      nearby: async () => {
        throw Error("failed");
      },
    }),
    /failed/,
  );
});
test("Google adapter observes country, location, closure, route status and destination index", async () => {
  const send: typeof fetch = async (url, opts) => {
    if (String(url).includes("geocode")) {
      assert.ok(String(url).includes("country%3AIN"));
      return Response.json({
        status: "OK",
        results: [
          {
            address_components: [{ types: ["country"], short_name: "IN" }],
            geometry: { location: { lat: 12.93, lng: 77.67 } },
          },
        ],
      });
    }
    const body = JSON.parse(String(opts?.body));
    assert.ok(!JSON.stringify(body).includes("Activ One"));
    if (String(url).includes("searchNearby")) {
      assert.deepEqual(body.includedPrimaryTypes, [
        "hospital",
        "general_hospital",
      ]);
      assert.equal(body.rankPreference, "POPULARITY");
      const item = {
        id: "a",
        displayName: { text: "Fixture General Hospital" },
        primaryType: "hospital",
        businessStatus: "OPERATIONAL",
        location,
        addressComponents: [{ types: ["country"], shortText: "IN" }],
        websiteUri: "javascript:void(0)",
      };
      return Response.json({
        places: [
          item,
          { ...item, id: "b" },
          { ...item, id: "c" },
          { ...item, id: "closed", businessStatus: "CLOSED_TEMPORARILY" },
          { ...item, id: "other", addressComponents: [] },
          { ...item, id: "doc", primaryType: "doctor" },
          ...[
            "ll",
            "Dr. Example",
            "Pulmonary Department",
            "Emergency Ambulance Service",
            "MRI hospital",
            "Example Hospital Pharmacy",
            "Example Hospital Cardiology Department",
            "Example Medical",
          ].map((text) => ({ ...item, id: text, displayName: { text } })),
        ],
      });
    }
    assert.equal(body.destinations.length, 3);
    const valid = {
      originIndex: 0,
      status: {},
      condition: "ROUTE_EXISTS",
      distanceMeters: 2200,
      duration: "100s",
    };
    return Response.json([
      { ...valid, destinationIndex: 1 },
      { ...valid, destinationIndex: 0, status: { code: 7 } },
      { ...valid, destinationIndex: 2, condition: "ROUTE_NOT_FOUND" },
    ]);
  };
  const r = await discover(
    input,
    googleProvider("fixture", new AbortController().signal, send),
  );
  assert.equal(r.results.length, 3);
  assert.equal(r.results[0].id, "b");
  assert.equal(r.results[0].durationSec, 100);
  assert.equal(r.results[1].distanceM, undefined);
  assert.equal(r.results[2].durationSec, undefined);
  assert.equal(r.results[0].website, undefined);
});
test("ambiguous addresses and invalid responses fail closed", async () => {
  const adapter = (data: unknown) =>
    googleProvider("fixture", new AbortController().signal, async () =>
      Response.json(data),
    );
  await assert.rejects(
    adapter({ status: "OK", results: [{ partial_match: true }] }).resolve(
      "test",
    ),
    /ambiguous/,
  );
  await assert.rejects(
    adapter({ status: "ZERO_RESULTS" }).resolve("test"),
    /location/,
  );
  await assert.rejects(
    adapter({ status: "OK", results: [{}] }).resolve("test"),
    /india/,
  );
  await assert.rejects(
    adapter({ places: "invalid" }).nearby(location, 500),
    /provider/,
  );
});
test("provider diagnostics log fixed categories without raw requests or errors", async (t) => {
  const log = t.mock.method(console, "warn", () => {});
  const provider = googleProvider(
    "fixture-key",
    new AbortController().signal,
    async (url) =>
      String(url).includes("geocode")
        ? Response.json({
            status: "REQUEST_DENIED",
            error_message: "billing fixture-key private location",
          })
        : Response.json(
            {
              error: {
                message: "fixture-key private location",
                details: [{ reason: "SERVICE_DISABLED" }],
              },
            },
            { status: 403 },
          ),
  );
  await assert.rejects(provider.resolve("private location"), /provider/);
  await assert.rejects(provider.suggest("private location"), /provider/);
  assert.deepEqual(
    log.mock.calls.map((c) => c.arguments),
    [
      ["SETU_MAPS", "geocode", "BILLING", 200],
      ["SETU_MAPS", "autocomplete", "SERVICE_DISABLED", 403],
    ],
  );
});
test("the API rejects unexpected fields, unsupported plans and excessive payloads", async () => {
  const request = (data: object) =>
    endpoint(
      new Request("http://localhost/api/discovery", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "search",
          ...input,
          directoryOnly: true,
          ...data,
        }),
      }),
    );
  for (const invalid of [
    { location: " " },
    { plan: "unlisted" },
    { bed: "example" },
    { patient: "example" },
    { directoryOnly: 1 },
  ])
    assert.equal((await request(invalid)).status, 400);
  assert.equal((await request({ location: "x".repeat(2100) })).status, 413);
  const ok = await request({});
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("cache-control")!, /no-store/);
  assert.equal((await ok.json()).results.length, 4);
});
