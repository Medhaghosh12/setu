import test from "node:test";
import assert from "node:assert/strict";
import { discover } from "../lib/discovery/engine.mts";
import type { Facility } from "../lib/discovery/types.ts";
import { issue } from "../lib/coordination/store.mts";
import { rankFacilities } from "../lib/discovery/engine.mts";
test("voice shortlist signs only the two nearest branches, even when travel times differ", () => {
  const rows = Array.from({ length: 4 }, (_, i) => ({
    id: String(i),
    name: "Fixture " + i,
    address: "Fixture",
    pin: "560103",
    area: "Fixture",
    scope: "nearby" as const,
    owner: "Private",
    distanceM: (i + 1) * 1000,
    durationSec: (4 - i) * 60,
  }));
  const sorted = rankFacilities(rows.reverse(), {
    location: "560103",
    plan: "",
    preference: "",
    expanded: true,
  });
  assert.deepEqual(
    sorted.map((x) => x.id),
    ["0", "1", "2", "3"],
  );
  const receipt = issue(
    {
      source: "google",
      location: "Fixture",
      found: 4,
      results: sorted,
      plan: "",
    },
    "fixture-key",
    2,
  );
  assert.deepEqual(
    JSON.parse(receipt.payload).listings.map(
      (x: { facility: string }) => x.facility,
    ),
    ["0", "1"],
  );
  assert.deepEqual(
    JSON.parse(receipt.payload).candidates.map(
      (row: { facility: string }) => row.facility,
    ),
    ["2", "3"],
  );
});
test("category consent filters eighteen branches before counting or expanding results", async () => {
  const places = Array.from({ length: 18 }, (_, i) => ({
    id: String(i),
    name: "Hospital " + i,
    address: "Fixture road",
    pin: "560103",
    area: "Fixture",
    owner: i < 5 ? "Government" : "Private",
    scope: "nearby" as const,
    state: "Karnataka",
    coordinates: { latitude: 12.9, longitude: 77.6 },
    durationSec: (18 - i) * 60,
    distanceM: (18 - i) * 1000,
  }));
  const provider = {
    resolve: async () => ({
      origin: { latitude: 12.9, longitude: 77.6 },
      label: "Fixture",
    }),
    suggest: async () => [],
    nearby: async () => places,
    route: async (_origin: unknown, _places: Facility[]) => {},
  };
  const government = await discover(
    { location: "560103", plan: "", preference: "Government", expanded: true },
    provider,
  );
  assert.equal(government.found, 5);
  assert.equal(government.results.length, 5);
  assert.ok(government.results.every((x) => x.owner === "Government"));
  const both = await discover(
    {
      location: "560103",
      plan: "",
      preference: "Government|Private",
      expanded: true,
    },
    provider,
  );
  assert.equal(both.found, 18);
  assert.equal(both.results.length, 18);
  assert.equal(both.results[0].id, "17");
  const reversible = await discover(
    { location: "560103", plan: "", preference: "Government", expanded: true },
    provider,
  );
  assert.equal(reversible.found, 5);
});
