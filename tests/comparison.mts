import test from "node:test";
import assert from "node:assert/strict";
import {
  requirementMatches,
  leadingMatch,
  rankedMatches,
} from "../lib/comparison.ts";
import { place } from "../lib/coordination/provider.mts";
import type { Item, Preferences } from "../lib/enquiries.ts";
const p: Preferences = {
  context: "Road accident",
  specialty: "Emergency & Trauma",
  bed: "ICU",
  coverage: "Swasthya Sathi",
  language: "English",
  support: ["Oxygen support"],
  budget: "10000",
};
const item = (id: string, answers: Item["answers"]): Item => ({
  id,
  position: 1,
  name: id,
  state: "ended",
  updated: null,
  answers,
});
test("expanded comparison ranks completed eligible answers and preserves ranks while another enquiry is pending", () => {
  const best = item("best", {
    emergency: "yes",
    capability: "yes",
    bed: "yes",
    oxygen: "yes",
    scheme: "yes",
    cashless: "yes",
    deposit: 0,
  });
  const second = item("second", {
    emergency: "yes",
    bed: "yes",
    oxygen: "yes",
  });
  const pending = item("pending", null);
  assert.equal(rankedMatches([best, second, pending], p).get("best")?.rank, 1);
  assert.equal(
    rankedMatches([best, second, pending], p).get("second")?.rank,
    2,
  );
  assert.equal(rankedMatches([best, second, pending], p).has("pending"), false);
  assert.equal(
    rankedMatches([best, { ...best, id: "tie" }], p).get("best")?.tied,
    true,
  );
  assert.equal(
    rankedMatches(
      [best, { ...second, answers: { ...second.answers, bed: "no" } }],
      p,
    ).has("second"),
    false,
  );
});
test("comparison counts only requested confirmed criteria, treats unknown as unknown and doesn't rank unfinished/tied or clinically unavailable cases", () => {
  const a = item("a", {
    emergency: "yes",
    capability: "yes",
    bed: "yes",
    oxygen: "yes",
    scheme: "yes",
    cashless: "yes",
    deposit: 10000,
    approval: "yes",
    ventilator: "yes",
  });
  const b = item("b", { emergency: "yes", bed: "yes" });
  assert.deepEqual(requirementMatches(a, p), {
    matched: 7,
    total: 7,
    unknown: 0,
    unavailable: false,
    finished: true,
  });
  assert.equal(requirementMatches(b, p).unknown, 5);
  assert.equal(leadingMatch([a, b], p), "a");
  assert.equal(leadingMatch([a, { ...a, id: "tie" }], p), undefined);
  assert.equal(leadingMatch([a, { ...b, answers: null }], p), undefined);
  assert.equal(
    leadingMatch([{ ...a, answers: { ...a.answers, bed: "no" } }, b], p),
    undefined,
  );
  assert.equal(
    requirementMatches({ ...a, hospitalType: "Government" }, p).total,
    6,
  );
  assert.equal(requirementMatches(a, { ...p, budget: "0" }).matched, 6);
  const range = {
    ...b,
    browser: {
      id: "s",
      state: "done" as const,
      answers: { bed: "yes" as const },
      range: { min: 5000, max: 15000 },
      updated: "",
    },
  };
  assert.equal(requirementMatches(range, p).unknown, 6);
});
test("listing contact lookup binds the place ID and rejects unsafe phone/map links", async () => {
  const send = async () =>
    Response.json({
      id: "fixture",
      displayName: { text: "Fixture Hospital" },
      nationalPhoneNumber: "080 1234 5678",
      googleMapsUri: "https://maps.google.com/?cid=123",
    });
  const row = await place("fixture", "fixture", send);
  assert.equal(row?.phone, "080 1234 5678");
  assert.equal(row?.maps, "https://maps.google.com/?cid=123");
  const unsafe = await place("fixture", "fixture", async () =>
    Response.json({
      id: "fixture",
      displayName: { text: "Fixture Hospital" },
      nationalPhoneNumber: "javascript:bad",
      googleMapsUri: "https://google.com.evil.invalid/maps",
    }),
  );
  assert.equal(unsafe?.phone, undefined);
  assert.equal(unsafe?.maps, undefined);
  assert.equal(
    await place("fixture", "fixture", async () =>
      Response.json({ id: "wrong", displayName: { text: "Other" } }),
    ),
    null,
  );
});
