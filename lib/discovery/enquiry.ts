import type { RequestData } from "../demo";
import type { Facility } from "./types";

// Local preparation only. A listing and its phone number are never dial targets.
export function prepareEnquiry(facility: Facility, request: RequestData) {
  const { specialty, bed, context, coverage, budget } = request;
  const questions = [
    {
      field: "emergency",
      text: "Is the emergency department accepting patients now?",
    },
    ...(request.emergencies?.length ? request.emergencies : [context])
      .filter(
        (value) => value && !["Not sure", "Other emergency"].includes(value),
      )
      .map((situation, index) => ({
        field: "context-" + index,
        text:
          "Can your team assess " +
          (situation === "Other"
            ? request.emergencyDetail || "the reported emergency"
            : situation.toLowerCase()) +
          " right now?",
      })),
    ...(specialty && !["Not sure", "Other"].includes(specialty)
      ? [
          {
            field: "capability",
            text: "Is " + specialty.toLowerCase() + " available now?",
          },
        ]
      : []),
    {
      field: "available",
      text:
        "Is " +
        (bed === "ICU bed" || bed === "ICU"
          ? "an ICU bed"
          : "a " + (bed && bed !== "Not sure" ? bed : "bed").toLowerCase()) +
        " available?",
    },
    ...(request.support || []).map((support) => ({
      field: support,
      text:
        support === "Blood availability"
          ? "Can you check blood availability" +
            (request.bloodGroup && request.bloodGroup !== "Not sure"
              ? " for reported blood group " +
                request.bloodGroup +
                " (unverified)"
              : "") +
            "? Please determine compatibility clinically."
          : "Is " + support.toLowerCase() + " available now?",
    })),
    ...(coverage && !["No health insurance", "Not sure"].includes(coverage)
      ? [
          {
            field: "scheme",
            text: "Does this branch accept " + coverage + " for the treatment?",
          },
          { field: "cashless", text: "Is cashless approval required?" },
        ]
      : []),
    ...(facility.owner === "Government"
      ? []
      : [
          {
            field: "deposit",
            text: "What initial deposit is required, if any?",
          },
          {
            field: "cost",
            text: "What are the estimated treatment costs, and what do they cover?",
          },
        ]),
    {
      field: "next",
      text: "Where should the patient go and what documents are needed?",
    },
  ];
  return {
    facilityId: facility.id,
    branch: facility.name,
    status: "unsent" as const,
    preferredDepositINR:
      budget && budget !== "unlimited" ? Number(budget) : null,
    budgetLimit:
      budget === "unlimited" ? "unlimited" : budget ? "maximum" : "skipped",
    support: request.support || [],
    bloodGroup: request.support?.includes("Blood availability")
      ? request.bloodGroup
      : undefined,
    emergencies: request.emergencies || [context].filter(Boolean),
    questions,
  };
}
