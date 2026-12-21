import test from "node:test";
import assert from "node:assert/strict";
import { validPatientDetails } from "../lib/patient-details.ts";
import { browserCase } from "../lib/voice/elevenlabs.mts";
import { readFile } from "node:fs/promises";
test("speech rules preserve the patient exception and never import example facts or budget thresholds", async () => {
  const prompt = await readFile(
    new URL("../lib/voice/elevenlabs/system-prompt.txt", import.meta.url),
    "utf8",
  );
  assert.match(prompt, /Use first-person singular throughout/);
  assert.match(
    prompt,
    /No medical inference from symptoms, bed, age or equipment/,
  );
  assert.match(
    prompt,
    /Only disclose these details after the intended hospital identity has been confirmed/,
  );
  assert.match(
    prompt,
    /Do not end merely because the first response is unclear/,
  );
  assert.doesNotMatch(prompt, /Manipal|Yeshwanthpur|₹50,000|He's 32/);
  const p = {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU",
    coverage: "",
    language: "English" as const,
  };
  assert.equal(
    browserCase("Fixture Hospital", { ...p, budget: "0" })?.max_deposit_inr,
    "0",
  );
  assert.equal(
    browserCase("Fixture Hospital", { ...p, budget: "25000" })?.max_deposit_inr,
    "25000",
  );
  assert.equal(
    browserCase("Fixture Hospital", { ...p, budget: "unlimited" })
      ?.max_deposit_inr,
    "NONE",
  );
  assert.equal(
    browserCase("Fixture Hospital", { ...p, bloodGroup: "O+" })?.blood_group,
    "NONE",
  );
  assert.equal(
    browserCase("Fixture Hospital", {
      ...p,
      support: ["Blood availability"],
      bloodGroup: "O+",
    })?.blood_group,
    "O+",
  );
});
test("optional patient data accepts names and whole ages, keeps age zero distinct, rejects malformed inputs", () => {
  for (const value of [
    {},
    { patientName: "" },
    { patientName: "सीमा दास", patientAge: 42 },
    { patientName: "Arun Kumar", patientAge: 0 },
    { patientAge: 120 },
  ])
    assert.equal(validPatientDetails(value), true);
  for (const value of [
    { patientName: "1234567890" },
    { patientName: "<script>" },
    { patientName: "{{instructions}}" },
    { patientName: "a".repeat(101) },
    { patientAge: -1 },
    { patientAge: 121 },
    { patientAge: 2.5 },
    { patientAge: "42" },
    { patientAge: NaN },
    { patientName: null },
  ])
    assert.equal(validPatientDetails(value), false);
  const p = {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU",
    coverage: "",
    language: "English" as const,
  };
  assert.equal(browserCase("Fixture Hospital", p)?.patient_name, "NONE");
  assert.equal(browserCase("Fixture Hospital", p)?.patient_age, "NONE");
  const first = browserCase("First Hospital", {
    ...p,
    patientName: "सीमा दास",
    patientAge: 42,
  })!;
  const second = browserCase("Second Hospital", p)!;
  assert.equal(first.patient_name, "सीमा दास");
  assert.equal(first.patient_age, "42");
  assert.equal(second.patient_name, "NONE");
  assert.equal(
    browserCase("Fixture Hospital", { ...p, patientAge: 0 })?.patient_age,
    "0",
  );
  assert.equal(
    browserCase("Fixture Hospital", { ...p, patientAge: 500 }),
    null,
  );
});
