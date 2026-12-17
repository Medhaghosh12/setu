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
    ...(context && context !== "Not sure" && context !== "Other emergency"
      ? [
          {
            field: "context",
            text:
              "Can your team assess this emergency now (" +
              context.toLowerCase() +
              ")?",
          },
        ]
      : []),
    ...(specialty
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
        (bed === "ICU bed"
          ? "an ICU bed"
          : "a " + (bed || "bed").toLowerCase()) +
        " available?",
    },
    ...(coverage
      ? [
          {
            field: "scheme",
            text: "Does this branch accept " + coverage + " for the treatment?",
          },
          { field: "cashless", text: "Is cashless approval required?" },
        ]
      : []),
    { field: "deposit", text: "What deposit is required?" },
    {
      field: "next",
      text: "Where should the patient go and what documents are needed?",
    },
  ];
  return {
    facilityId: facility.id,
    branch: facility.name,
    status: "unsent" as const,
    preferredDepositINR: budget ? Number(budget) : null,
    questions,
  };
}
