import type { RequestData } from "../demo.ts";
import { plans, type Facility } from "../discovery/types.ts";

// A server-owned, active demo enquiry. Never build this from the webhook body
// or use the recipient's phone to choose a hospital.
export type DemoEnquiry = {
  callSid: string;
  facility: Pick<Facility, "name">;
  request: Pick<RequestData, "context" | "specialty" | "bed" | "coverage">;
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
  const branch = facility.name.trim().normalize("NFC");
  const { context, specialty, bed, coverage } = request;
  if (
    !/^[\p{L}\p{M}\p{N} &().,'’+/\-–]{1,120}$/u.test(branch) ||
    !/\p{L}/u.test(branch) ||
    branch.replace(/[^\p{Nd}]/gu, "").length >= 7 ||
    !["English", "Hindi"].includes(language) ||
    !situations.includes(context) ||
    !specialties.includes(specialty) ||
    !beds.includes(bed) ||
    !coverageOptions.includes(coverage)
  )
    return null;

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
          emergency_context:
            !context || context === "Not sure" || context === "Other emergency"
              ? "NONE"
              : context,
          specialty: specialty || "NONE",
          bed_type: bed || "ANY",
          insurance_plan: coverage || "NONE",
        },
      },
    },
  };
}
