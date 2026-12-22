export const coverageGroups = [
  [
    "Government schemes",
    [
      "Ayushman Bharat PM-JAY",
      "Swasthya Sathi",
      "CGHS",
      "ESI/ESIC",
      "Other government scheme",
    ],
  ],
  [
    "Private insurance",
    [
      "Optima Secure",
      "Care Supreme",
      "Activ One",
      "ReAssure 2.0",
      "ReAssure 3.0",
      "Other private insurance",
    ],
  ],
  [
    "Other coverage",
    ["Employer-provided insurance", "Other health card or insurance"],
  ],
  ["Additional choices", ["No health insurance", "Not sure"]],
] as const;
export const coverageLabels: Record<string, string> = {
  "Ayushman Bharat PM-JAY": "Ayushman Bharat (PM-JAY)",
  CGHS: "Central Government Health Scheme (CGHS)",
  "ESI/ESIC": "Employees’ State Insurance (ESI/ESIC)",
  "Optima Secure": "HDFC ERGO – Optima Secure",
  "Care Supreme": "Care Health – Care Supreme",
  "Activ One": "Aditya Birla Health Insurance – Activ One",
  "ReAssure 2.0": "Niva Bupa – ReAssure 2.0",
  "ReAssure 3.0": "Niva Bupa – ReAssure 3.0",
};
export const coverageKinds = [
  "government",
  "private",
  "employer",
  "other",
  "none",
  "unknown",
] as const;
export type CoverageKind = (typeof coverageKinds)[number];
export const customCoverage: Record<string, CoverageKind> = {
  "Other government scheme": "government",
  "Other private insurance": "private",
  "Employer-provided insurance": "employer",
  "Other health card or insurance": "other",
};
export function kindForCoverage(value: string): CoverageKind | undefined {
  if (customCoverage[value]) return customCoverage[value];
  if (coverageGroups[0][1].includes(value as never)) return "government";
  if (coverageGroups[1][1].includes(value as never)) return "private";
  return value === "No health insurance"
    ? "none"
    : value === "Not sure"
      ? "unknown"
      : undefined;
}
