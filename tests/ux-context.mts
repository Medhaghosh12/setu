import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { answers } from "../lib/coordination/events.mts";
import { practiceCase } from "../lib/voice/exotel.mts";
import { prepareEnquiry } from "../lib/discovery/enquiry.ts";
import { defaults } from "../lib/demo.ts";
import type { Preferences } from "../lib/enquiries.ts";
import type { Facility } from "../lib/discovery/types.ts";

const preferences: Preferences = {
  context: "Not sure",
  specialty: "",
  bed: "Not sure",
  coverage: "Example Health Plan",
  language: "English",
  support: ["Oxygen support", "Blood availability"],
  bloodGroup: "O+",
  budget: "0",
};
test("new case data supports custom plans and independent resources without inferring clinical facts", () => {
  const prepared = practiceCase({
    facility: { name: "Fixture Hospital" },
    request: { ...preferences, hospitalType: "Government" },
    language: "English",
  });
  assert.ok(prepared);
  assert.equal(
    prepared.response.data.session_constants.insurance_plan,
    "Example Health Plan",
  );
  assert.match(
    prepared.response.data.session_constants.emergency_context,
    /Oxygen support.*Blood availability.*unverified.*O\+/,
  );
  assert.match(
    prepared.response.data.session_constants.emergency_context,
    /Hospital category: Government/,
  );
  assert.equal(prepared.response.data.session_constants.specialty, "NONE");
  const input = {
    oxygen: "yes",
    blood: "no",
    ventilator: "yes",
    deposit: 0,
    estimated_cost: 25000,
  };
  assert.deepEqual(answers(input, preferences, "Private"), {
    oxygen: "yes",
    blood: "no",
    deposit: 0,
    estimated_cost: 25000,
  });
  assert.deepEqual(answers(input, preferences, "Government"), {
    oxygen: "yes",
    blood: "no",
  });
  assert.equal(
    answers({ estimated_cost: -1 }, preferences).estimated_cost,
    undefined,
  );
  assert.equal(
    answers(
      { scheme: "yes", cashless: "yes" },
      { ...preferences, coverage: "No health insurance" },
    ).scheme,
    undefined,
  );
});

test("zero, unlimited and skipped deposit stay distinct; government branches skip cost questions", () => {
  const row: Facility = {
    id: "fixture",
    name: "Fixture Hospital",
    address: "Fixture road",
    pin: "560103",
    area: "Fixture",
    owner: "Government",
    scope: "nearby",
  };
  const request = { ...defaults, ...preferences };
  const government = prepareEnquiry(row, request);
  assert.ok(
    government.questions.every((x) => !["deposit", "cost"].includes(x.field)),
  );
  const privateRow = { ...row, owner: "Private" };
  const zero = prepareEnquiry(privateRow, request);
  assert.equal(zero.preferredDepositINR, 0);
  assert.equal(zero.budgetLimit, "maximum");
  assert.equal(
    prepareEnquiry(privateRow, { ...request, budget: "unlimited" }).budgetLimit,
    "unlimited",
  );
  assert.equal(
    prepareEnquiry(privateRow, { ...request, budget: "" }).budgetLimit,
    "skipped",
  );
  assert.ok(zero.questions.some((x) => x.field === "cost"));
});

test("FAQ patch preserves every unrelated question and answer, changes two and removes only the named entry", async () => {
  const baseline = JSON.parse(
    await readFile(
      new URL("../docs/ux-faq-baseline.json", import.meta.url),
      "utf8",
    ),
  ) as string[][];
  const source = await readFile(
    new URL("../app/page.tsx", import.meta.url),
    "utf8",
  );
  const changed = [
    "Can I use my Swasthya Sathi card or private insurance?",
    "Do I have to download an app or create an account?",
  ];
  const removed = "Where can I use SETU?";
  const section = source
    .split("const questions = [")[1]
    .split("export default function")[0];
  let previous = -1;
  for (const [question, answer] of baseline) {
    if (changed.includes(question) || question === removed) {
      assert.ok(!section.includes(JSON.stringify(question)));
      continue;
    }
    const position = section.indexOf(JSON.stringify(question));
    assert.ok(position > previous, "Original FAQ order retained: " + question);
    assert.ok(
      section.includes(JSON.stringify(answer)),
      "Original answer retained: " + question,
    );
    previous = position;
  }
  assert.equal((section.match(/^\s*\[/gm) || []).length, baseline.length - 1);
  assert.ok(
    section.includes(
      "Can I use my government health card or private insurance?",
    ),
  );
  assert.ok(
    section.includes("Do I need to download an app or create an account?"),
  );
});
