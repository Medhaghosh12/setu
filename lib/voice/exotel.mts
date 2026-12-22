import {
  emergencies,
  wards,
  supports,
  bloodGroups,
  hospitalTypes,
  specialists,
} from "../request-options.ts";
import type { RequestData } from "../demo.ts";
import { validPatientDetails } from "../patient-details.ts";
import { coverageKinds } from "../coverage.ts";
import { plans, type Facility } from "../discovery/types.ts";

// A server-owned, active demo enquiry. Never build this from the webhook body
// or use the recipient's phone to choose a hospital.
export type DemoEnquiry = {
  callSid: string;
  facility: Pick<Facility, "name">;
  request: Pick<RequestData, "context" | "specialty" | "bed" | "coverage"> &
    Partial<
      Pick<
        RequestData,
        | "emergencies"
        | "emergencyDetail"
        | "support"
        | "bloodGroup"
        | "hospitalTypes"
        | "budget"
        | "hospitalType"
        | "patientName"
        | "patientAge"
        | "coverageCategory"
      >
    >;
  language: "English" | "Hindi";
};

// Only reviewed form values may become prompt data. A custom wallet label can
// contain personal information, so it needs review before voice use.
const situations = [
  "",
  "Not sure",
  "Other emergency",
  "Road accident",
  "Injury",
  "Chest pain",
  "Breathing difficulty",
  "Possible stroke",
];
const specialties = [
  "",
  "Trauma care",
  "Cardiology",
  "Neurology",
  "Paediatrics",
  "Orthopaedics",
  "Obstetrics",
];
const beds = ["", "ICU bed", "General bed", "Paediatric bed"];
const coverageOptions = ["", ...plans, "Private insurance"];

// Pure response builder for an authenticated Session Start. A null result
// means stop the demo. Never send an empty success or a sample case instead.
export function sessionStart(callSid: string, active: DemoEnquiry | null) {
  if (
    !active ||
    typeof callSid !== "string" ||
    !callSid.trim() ||
    callSid !== active.callSid
  )
    return null;

  return practiceCase(active);
}

// The saved comparison can preview the exact same greeting without calling
// Exotel. Only the authenticated Session Start path can supply it to a call.
export function practiceCase(active: Omit<DemoEnquiry, "callSid">) {
  const { facility, request, language } = active;
  if (typeof facility?.name !== "string" || !request) return null;
  if (!validPatientDetails(request)) return null;
  if (
    request.coverageCategory !== undefined &&
    !coverageKinds.includes(request.coverageCategory)
  )
    return null;
  const branch = facility.name.trim().normalize("NFC");
  const { context, specialty, bed, coverage } = request;
  if (
    !/^[\p{L}\p{M}\p{N} &().,'’+/\-–]{1,120}$/u.test(branch) ||
    !/\p{L}/u.test(branch) ||
    branch.replace(/[^\p{Nd}]/gu, "").length >= 7 ||
    !["English", "Hindi"].includes(language) ||
    ![...situations, ...emergencies].includes(context) ||
    !(
      [...specialties, ...specialists].includes(specialty) ||
      /^[\p{L}\p{M} &().,'/–-]{1,80}$/u.test(specialty)
    ) ||
    ![...beds, ...wards].includes(bed) ||
    !(
      coverageOptions.includes(coverage) ||
      (typeof coverage === "string" &&
        /^[\p{L}\p{M}\p{N} &().,’–—/'-]{1,80}$/u.test(coverage) &&
        coverage.replace(/[^\p{Nd}]/gu, "").length < 7)
    )
  )
    return null;

  if (
    (request.emergencies &&
      (!Array.isArray(request.emergencies) ||
        request.emergencies.length > 15 ||
        request.emergencies.some((x) => !emergencies.includes(x)))) ||
    (request.support &&
      (!Array.isArray(request.support) ||
        request.support.length > 3 ||
        request.support.some((x) => !supports.includes(x)))) ||
    (request.bloodGroup && !bloodGroups.includes(request.bloodGroup)) ||
    (request.hospitalTypes &&
      (!Array.isArray(request.hospitalTypes) ||
        request.hospitalTypes.length > 4 ||
        request.hospitalTypes.some((x) => !hospitalTypes.includes(x)))) ||
    (request.emergencyDetail &&
      (typeof request.emergencyDetail !== "string" ||
        request.emergencyDetail.length > 300)) ||
    (request.budget && !/^(unlimited|[0-9]{1,8})$/.test(request.budget))
  )
    return null;
  const reported = [
    !context || ["Not sure", "Other emergency"].includes(context)
      ? ""
      : request.emergencies?.join(", ") || context,
    request.emergencyDetail,
    request.support?.join(", "),
    request.support?.includes("Blood availability") && request.bloodGroup
      ? "Reported blood group (unverified): " + request.bloodGroup
      : "",
    request.hospitalType ? "Hospital category: " + request.hospitalType : "",
  ];
  const greeting =
    language === "Hindi"
      ? "नमस्ते, मैं सेतु की एआई असिस्टेंट हूँ। ये एक डेमो कॉल है। क्या आप " +
        branch +
        " की एडमिशन टीम की ओर से जवाब दे सकते हैं?"
      : "Hi, I’m SETU’s AI assistant. For this short demo, could you play the admissions coordinator at " +
        branch +
        "?";

  return {
    http_code: 200,
    response: {
      data: {
        greeting_message: { text: greeting },
        session_constants: {
          setu_mode: "SETU_DEMO",
          hospital_name: branch,
          language,
          emergency_context: reported.filter(Boolean).join("; ") || "NONE",
          specialty: ["Not sure", "Other"].includes(specialty)
            ? "NONE"
            : specialty || "NONE",
          bed_type: bed === "Not sure" ? "ANY" : bed || "ANY",
          insurance_plan: ["No health insurance", "Not sure"].includes(coverage)
            ? "NONE"
            : coverage || "NONE",
        },
      },
    },
  };
}
