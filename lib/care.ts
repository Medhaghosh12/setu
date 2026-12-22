import { plans } from "./discovery/types.ts";
import { languages } from "./languages.ts";

export const relations = [
  "Myself",
  "Mother",
  "Father",
  "Partner",
  "Child",
  "Dependant",
  "Other family member",
] as const;
export const ownerships = ["Government / charitable first", "Private first"];
export const coverages = [...plans, "Private insurance"];
export const recipients = [
  "SETU Dashboard only",
  "WhatsApp",
  "Email",
  "WhatsApp & Email",
  "Account only",
  "Ask me on WhatsApp",
  "Ask another recipient",
] as const;
export const maxPeople = 10;
export type Person = {
  id: string;
  label: string;
  relation: (typeof relations)[number];
  coverage: string;
  ownership: string;
  language: "English" | "Hindi";
};
export type CareSettings = {
  people: Person[];
  updates: (typeof recipients)[number];
  updateLanguage?: string;
};
export type CareRecord = {
  owner: string;
  revision: number;
  settings: CareSettings;
};
export function blankPerson(relation: Person["relation"]): Person {
  return {
    id: crypto.randomUUID(),
    relation,
    label: "",
    coverage: "",
    ownership: "",
    language: "English",
  };
}
export const emptyCare: CareSettings = { people: [], updates: "Account only" };

export function displayPerson(p: Person) {
  return p.label ? p.label + " · " + p.relation : p.relation;
}
export function validSettings(value: unknown): value is CareSettings {
  const settings = value as CareSettings;
  if (
    !settings ||
    Object.keys(settings).some(
      (k) => !["people", "updates", "updateLanguage"].includes(k),
    ) ||
    (settings.updateLanguage !== undefined &&
      !languages.some((l) => l[1] === settings.updateLanguage)) ||
    !recipients.includes(settings.updates) ||
    !Array.isArray(settings.people) ||
    settings.people.length > maxPeople
  )
    return false;
  const ids = new Set<string>(),
    labels = new Set<string>();
  let self = false;
  for (const p of settings.people) {
    if (
      !p ||
      Object.keys(p).sort().join() !==
        "coverage,id,label,language,ownership,relation" ||
      typeof p.id !== "string" ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(p.id) ||
      ids.has(p.id) ||
      !relations.includes(p.relation) ||
      (p.relation === "Myself" && self) ||
      typeof p.label !== "string" ||
      p.label !== p.label.trim() ||
      (p.label !== "" && !/^[\p{L}][\p{L}\p{M} .’'-]{0,31}$/u.test(p.label)) ||
      !["English", "Hindi"].includes(p.language) ||
      (p.coverage !== "" && !coverages.includes(p.coverage)) ||
      (p.ownership !== "" && !ownerships.includes(p.ownership))
    )
      return false;
    const name = displayPerson(p).normalize("NFC").toLowerCase();
    if (labels.has(name)) return false;
    ids.add(p.id);
    labels.add(name);
    if (p.relation === "Myself") self = true;
  }
  return true;
}
