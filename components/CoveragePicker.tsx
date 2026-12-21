"use client";
const groups = [
  [
    "Government Health Schemes",
    [
      "Ayushman Bharat PM-JAY",
      "Swasthya Sathi",
      "CGHS",
      "ESI/ESIC",
      "Other government scheme",
    ],
  ],
  [
    "Private Health Insurance",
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
    "Other Coverage",
    ["Employer-provided insurance", "Other health card or insurance"],
  ],
  ["Additional Options", ["No health insurance", "Not sure"]],
] as const;
const labels: Record<string, string> = {
  "Optima Secure": "HDFC ERGO – Optima Secure",
  "Care Supreme": "Care Health – Care Supreme",
  "Activ One": "Aditya Birla Health Insurance – Activ One",
  "ReAssure 2.0": "Niva Bupa – ReAssure 2.0",
  "ReAssure 3.0": "Niva Bupa – ReAssure 3.0",
  CGHS: "Central Government Health Scheme (CGHS)",
  "ESI/ESIC": "Employees’ State Insurance (ESI/ESIC)",
};
export default function CoveragePicker({
  value,
  onChange,
  saved,
}: {
  value: string;
  onChange: (s: string) => void;
  saved: string[];
}) {
  const all: ReadonlyArray<readonly [string, readonly string[]]> = [
    ...(saved.length
      ? [["Saved Health Cards", saved] as [string, string[]]]
      : []),
    ...groups,
  ];
  const known = all.some(([, items]) => items.includes(value));
  return (
    <label className="field">
      <span>Health card or insurance (Optional)</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select a health card or insurance</option>
        {value && !known && <option value={value}>{value}</option>}
        {all.map(([group, items]) => (
          <optgroup key={group} label={group}>
            {[...new Set(items)].map((option) => (
              <option key={option} value={option}>{labels[option] || option}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
