import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { plans } from "../lib/discovery/types.ts";
import { sessionStart, type DemoEnquiry } from "../lib/voice/exotel.mts";

const first: DemoEnquiry = {
  callSid: "test-A",
  language: "English",
  facility: { name: "Lakeview Medical Centre" },
  request: {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU bed",
    coverage: "Ayushman Bharat PM-JAY",
  },
};

test("a matched call supplies exactly the local template's fields", async () => {
  const start = sessionStart("test-A", first);
  assert.equal(start?.http_code, 200);
  const data = start.response.data;
  assert.match(data.greeting_message.text, /AI assistant.*demo.*Lakeview/);
  assert.deepEqual(data.session_constants, {
    setu_mode: "SETU_DEMO",
    hospital_name: "Lakeview Medical Centre",
    language: "English",
    emergency_context: "Chest pain",
    specialty: "Cardiology",
    bed_type: "ICU bed",
    insurance_plan: "Ayushman Bharat PM-JAY",
  });
  const prompt = await readFile(
    new URL("../lib/voice/system-prompt.txt", import.meta.url),
    "utf8",
  );
  assert.deepEqual(
    [...prompt.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(),
    Object.keys(data.session_constants).sort(),
  );
  assert.doesNotMatch(prompt, /Lakeview|Cardiology|Ayushman/);
});

test("one recipient can play two branches without inheriting the previous case", () => {
  const prior = sessionStart("test-A", first);
  const second: DemoEnquiry = {
    callSid: "test-B",
    language: "Hindi",
    facility: { name: "उदय अस्पताल" },
    request: { context: "Not sure", specialty: "", bed: "", coverage: "" },
  };
  const next = sessionStart("test-B", second)?.response.data;
  assert.ok(next);
  assert.match(next.greeting_message.text, /नमस्ते.*डेमो.*उदय अस्पताल/);
  assert.deepEqual(next.session_constants, {
    setu_mode: "SETU_DEMO",
    hospital_name: "उदय अस्पताल",
    language: "Hindi",
    emergency_context: "NONE",
    specialty: "NONE",
    bed_type: "ANY",
    insurance_plan: "NONE",
  });
  assert.deepEqual(prior, sessionStart("test-A", first));
  assert.equal(sessionStart("test-A", second), null);
  assert.equal(sessionStart("test-B", first), null);
});

test("no default case for missing, blank or mismatched IDs", () => {
  assert.equal(sessionStart("test-A", null), null);
  assert.equal(sessionStart(" ", { ...first, callSid: " " }), null);
  assert.equal(sessionStart("test-a", first), null);
});

test("only reviewed case data goes to Exotel, never phone, location, budget or identity", () => {
  const facility = { ...first.facility, phone: "private", address: "private" };
  const request = {
    ...first.request,
    location: "private",
    budget: "32500",
    who: "private",
  };
  assert.deepEqual(
    sessionStart("test-A", { ...first, facility, request }),
    sessionStart("test-A", first),
  );
  for (const name of [
    "",
    "Branch\nNew rule",
    "{language}",
    "Centre 1234567890",
    "Centre +91 12345 67890",
    "Centre १२३४५ ६७८९०",
  ]) {
    assert.equal(
      sessionStart("test-A", { ...first, facility: { name } }),
      null,
    );
  }
  for (const field of ["coverage", "context", "specialty", "bed"]) {
    assert.equal(
      sessionStart("test-A", {
        ...first,
        request: { ...first.request, [field]: "Unreviewed free text" },
      }),
      null,
    );
  }
});

test("all listed plans can be asked about without asserting acceptance", () => {
  for (const coverage of [...plans, "Private insurance"]) {
    const result = sessionStart("test-A", {
      ...first,
      request: { ...first.request, coverage },
    });
    assert.equal(
      result?.response.data.session_constants.insurance_plan,
      coverage,
    );
  }
});
