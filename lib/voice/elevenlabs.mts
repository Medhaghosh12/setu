import { practiceCase } from "./exotel.mts";
import { answers as normalize } from "../coordination/events.mts";
import type { Preferences, Answers } from "../enquiries.ts";
import { kindForCoverage } from "../coverage.ts";
export type BrowserCase = Record<string, string>;
export function browserCase(
  name: string,
  preferences: Preferences,
  hospitalType?: string,
): BrowserCase | null {
  // Google listing names may include separators and long branch descriptors.
  // Keep the stricter legacy Exotel payload rules out of browser hospital names.
  const branch = typeof name === "string" ? name.trim().normalize("NFC") : "";
  if (
    !branch ||
    branch.length > 300 ||
    !/\p{L}/u.test(branch) ||
    /[\p{Cc}{}<>\u2028\u2029]/u.test(branch)
  )
    return null;
  const c = practiceCase({
    facility: { name: "Hospital" },
    request: {
      ...preferences,
      hospitalType,
    },
    language: preferences.language,
  });
  if (!c) return null;
  return {
    ...c.response.data.session_constants,
    hospital_name: branch,
    hospital_branch: "NONE",
    hospital_type: hospitalType || "NONE",
    care_for: "NONE",
    blood_group: preferences.support?.includes("Blood availability")
      ? preferences.bloodGroup || "NONE"
      : "NONE",
    max_deposit_inr:
      preferences.budget && preferences.budget !== "unlimited"
        ? preferences.budget
        : "NONE",
    patient_name: preferences.patientName?.trim() || "NONE",
    patient_age:
      preferences.patientAge === undefined
        ? "NONE"
        : String(preferences.patientAge),
    patient_gender: "NONE",
    patient_location: "NONE",
    medical_condition:
      [
        preferences.emergencies?.join(", ") || preferences.context,
        preferences.emergencyDetail,
      ]
        .filter(Boolean)
        .join("; ") || "NONE",
    urgency_level: "As reported; do not invent urgency",
    department: preferences.specialty || "NONE",
    specialist_required: preferences.specialty || "NONE",
    medical_support: preferences.support?.join(", ") || "NONE",
    emergency_care: "Emergency assessment",
    additional_requirements: preferences.bloodGroup
      ? "Reported blood group (unverified): " + preferences.bloodGroup
      : "NONE",
    insurance_type:
      preferences.coverageCategory ||
      kindForCoverage(preferences.coverage) ||
      (preferences.coverage ? "As selected" : "NONE"),
    insurance_provider:
      (
        {
          "Activ One": "Aditya Birla Health Insurance",
          "Optima Secure": "HDFC ERGO",
          "Care Supreme": "Care Health",
          "ReAssure 2.0": "Niva Bupa",
          "ReAssure 3.0": "Niva Bupa",
        } as Record<string, string>
      )[preferences.coverage] || "NONE",
    payment_preference:
      preferences.budget === "0"
        ? "No upfront deposit preference"
        : preferences.budget === "unlimited"
          ? "No deposit limit specified"
          : preferences.budget
            ? "Maximum deposit preference; do not propose an amount"
            : "NONE",
    preferred_language: preferences.language,
  };
}
export const record = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
export function collect(raw: unknown, p: Preferences, hospitalType?: string) {
  const values = record(raw);
  const value = (k: string) => record(values[k]).value;
  if (value("practice_valid") !== "yes")
    return { answers: {} as Answers, range: null };
  const plain = Object.fromEntries(
    Object.keys(values).map((k) => [k, value(k)]),
  );
  const answers = normalize(plain, p, hospitalType);
  const min = value("deposit_min"),
    max = value("deposit_max");
  const money = (v: unknown): v is number =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 10000000;
  const range =
    hospitalType !== "Government" &&
    answers.deposit === undefined &&
    money(min) &&
    money(max) &&
    min < max
      ? { min, max }
      : null;
  return { answers, range };
}
