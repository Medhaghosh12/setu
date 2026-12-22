// Shared request and response types. All timing and sample values belong to this demo provider.
export type RequestData = {
  patientName?: string;
  patientAge?: number;
  hospitalType?: string;
  emergencies?: string[];
  emergencyDetail?: string;
  support?: string[];
  bloodGroup?: string;
  hospitalTypes?: string[];
  language?: "English" | "Hindi";
  personId?: string;
  location: string;
  who: string;
  context: string;
  bed: string;
  coverage: string;
  coverageCategory?: import("./coverage").CoverageKind;
  ownership: string;
  specialty: string;
  budget: string;
  remote: boolean;
};
export const defaults: RequestData = {
  location: "",
  who: "",
  context: "",
  bed: "",
  coverage: "",
  ownership: "",
  specialty: "",
  budget: "",
  remote: false,
};
export type Search = {
  request: RequestData;
  started: number;
  stopped?: number;
  selected: string[];
};
export type Answer = {
  emergency: boolean | null;
  capability: boolean | null;
  available: boolean | null;
  scheme: boolean | null;
  cashless: "Possible" | "Pending" | "Unknown" | "Not applicable";
  deposit: number | null;
  next: string;
};
export type Facility = {
  id: string;
  name: string;
  type: string;
  km: number;
  minutes: number;
};
export type Result = Facility & {
  phase:
    | "Waiting"
    | "Calling"
    | "Collecting information"
    | "Response received"
    | "Unanswered"
    | "Cancelled";
  report?: Answer;
  reportedAt?: number;
};
export type Snapshot = {
  found: number;
  started: number;
  replies: number;
  done: boolean;
  results: Result[];
};

type Scenario = Facility & { finish: number; response?: Answer };
const sample: Scenario[] = [
  {
    id: "lake",
    name: "Lakeview Medical Centre",
    type: "Government",
    km: 4.2,
    minutes: 14,
    finish: 5600,
    response: {
      emergency: true,
      capability: true,
      available: true,
      scheme: true,
      cashless: "Possible",
      deposit: null,
      next: "Check in at the emergency reception. Confirm availability and eligibility with the admission desk.",
    },
  },
  {
    id: "park",
    name: "Parkside Multispeciality",
    type: "Private",
    km: 2.8,
    minutes: 9,
    finish: 9500,
    response: {
      emergency: true,
      capability: null,
      available: null,
      scheme: true,
      cashless: "Pending",
      deposit: 10000,
      next: "Contact the duty coordinator for a bed update and ask the insurance desk about approval.",
    },
  },
  {
    id: "green",
    name: "Greenview Nursing Home",
    type: "Nursing home",
    km: 1.6,
    minutes: 7,
    finish: 12500,
  },
  {
    id: "east",
    name: "Eastbank General Hospital",
    type: "Charitable",
    km: 5.7,
    minutes: 18,
    finish: 15800,
    response: {
      emergency: true,
      capability: true,
      available: false,
      scheme: null,
      cashless: "Unknown",
      deposit: 5000,
      next: "The requested bed was reported unavailable. Confirm capacity before travelling.",
    },
  },
  {
    id: "sun",
    name: "Sunrise City Hospital",
    type: "Private",
    km: 6.1,
    minutes: 21,
    finish: 19000,
    response: {
      emergency: true,
      capability: true,
      available: true,
      scheme: false,
      cashless: "Not applicable",
      deposit: 15000,
      next: "Speak with the emergency desk. Ask for an updated deposit estimate before admission.",
    },
  },
];

// Separate location fixtures from the repeatable reply sequence.
const kolkata: Facility[] = [
  {
    id: "river",
    name: "Riverside Medical College",
    type: "Government",
    km: 3.6,
    minutes: 15,
  },
  {
    id: "garden",
    name: "Garden Reach Care Centre",
    type: "Private",
    km: 2.4,
    minutes: 12,
  },
  {
    id: "lotus",
    name: "Lotus Nursing Home",
    type: "Nursing home",
    km: 1.9,
    minutes: 10,
  },
  {
    id: "hope",
    name: "Hope Community Hospital",
    type: "Charitable",
    km: 6.5,
    minutes: 25,
  },
  {
    id: "avenue",
    name: "Avenue Multispeciality",
    type: "Private",
    km: 5.8,
    minutes: 20,
  },
];

export function demoSnapshot(search: Search, now: number): Snapshot {
  const elapsed = (search.stopped ?? now) - search.started;
  const cancelled = search.stopped !== undefined;
  const useKolkata = /kolkata|west bengal/i.test(search.request.location);
  const results: Result[] =
    elapsed < 2000
      ? []
      : sample.map(({ finish, response, ...defaultFacility }, i) => {
          const facility = useKolkata ? kolkata[i] : defaultFacility;
          const start = 2500 + i * 1800;
          if (elapsed >= finish) {
            if (!response) return { ...facility, phase: "Unanswered" };
            return {
              ...facility,
              phase: "Response received",
              reportedAt: search.started + finish,
              report: response,
            };
          }
          return {
            ...facility,
            phase: cancelled
              ? "Cancelled"
              : elapsed < start
                ? "Waiting"
                : elapsed < start + 1600
                  ? "Calling"
                  : "Collecting information",
          };
        });
  return {
    found: elapsed >= 1000 ? 12 : 0,
    started: sample.filter((_, i) => elapsed >= 2500 + i * 1800).length,
    replies: results.filter((r) => r.report).length,
    done: cancelled || elapsed >= Math.max(...sample.map((s) => s.finish)),
    results,
  };
}

export function bedStatus(r: Result, req: RequestData) {
  const bed = req.bed || "Bed";
  if (!r.report)
    return r.phase === "Unanswered" ? "No response received" : r.phase;
  if (r.report.available === null) return "Availability pending";
  return (
    bed + " reported " + (r.report.available ? "available" : "unavailable")
  );
}
export function schemeStatus(r: Result, req: RequestData) {
  if (!req.coverage) return "Coverage not requested";
  if (r.report?.scheme == null) return "Coverage not confirmed";
  return r.report.scheme
    ? "Scheme acceptance reported"
    : "Scheme not accepted (reported)";
}
export function deposit(r: Result) {
  const value = r.report?.deposit;
  return value == null
    ? "Deposit not confirmed"
    : "Estimated deposit ₹" + value.toLocaleString("en-IN");
}
export function capability(r: Result, req: RequestData) {
  const label = req.specialty || "Emergency care";
  if (r.report?.capability == null) return label + " not confirmed";
  return label + (r.report.capability ? " reported" : " unavailable");
}
export function sortResults(
  results: Result[],
  order: string,
  req: RequestData,
) {
  const priority = (r: Result) => {
    if (order === "Distance") return r.km;
    if (order === "Coverage" && req.coverage)
      return r.report?.scheme === true ? 0 : r.report?.scheme === false ? 2 : 1;
    if (order === "Government first") return r.type === "Government" ? 0 : 1;
    if (req.ownership === "Government / charitable first")
      return ["Government", "Charitable"].includes(r.type) ? 0 : 1;
    if (req.ownership === "Private first") return r.type === "Private" ? 0 : 1;
    return 0;
  };
  return [...results].sort((a, b) => priority(a) - priority(b));
}
