import type { Discovery, Facility } from "./discovery/types";
import type { Preferences } from "./enquiries";
import type { RequestData } from "./demo";

export function enquiryPreferences(draft: RequestData): Preferences {
  const {
    context,
    specialty,
    bed,
    coverage,
    emergencies,
    emergencyDetail,
    support,
    bloodGroup,
    hospitalTypes,
    budget,
    patientName,
    patientAge,
    coverageCategory,
  } = draft;
  return {
    context,
    specialty,
    bed,
    coverage,
    emergencies,
    emergencyDetail,
    support,
    bloodGroup,
    hospitalTypes,
    budget,
    patientName: patientName?.trim(),
    patientAge,
    coverageCategory,
    language: draft.language || "English",
  };
}
type CachedProximity = { expires: number; origin: string; rows: Facility[] };
export function cacheProximity(id: string, result: Discovery, origin: string) {
  try {
    sessionStorage.setItem(
      "setu.proximity." + id,
      JSON.stringify({
        expires: Date.now() + 1800000,
        origin,
        rows: result.results.slice(0, 5),
      }),
    );
  } catch {}
}
export function readProximity(id: string): CachedProximity | undefined {
  try {
    const key = "setu.proximity." + id;
    const value = JSON.parse(sessionStorage.getItem(key) || "null");
    if (!value || value.expires <= Date.now()) {
      sessionStorage.removeItem(key);
      return;
    }
    if (Array.isArray(value.rows) && value.rows.length <= 5) return value;
  } catch {}
}
