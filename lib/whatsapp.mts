// Fixed copy for the demo. No request fields, account IDs or destinations in drafts.
const templates = {
  reporter: {
    name: "setu_demo_comparison",
    en: "SETU demo · Your sample hospital comparison is ready. Open SETU to review the practice replies. No bed has been booked.",
    hi: "SETU डेमो · अस्पतालों की तुलना तैयार है। अभ्यास के जवाब देखने के लिए SETU खोलें। कोई बेड बुक नहीं किया गया है।",
  },
  recipient: {
    name: "setu_demo_update",
    en: "SETU demo · The person coordinating this demo has an update for you. Please contact them for details. No booking has been made.",
    hi: "SETU डेमो · इस डेमो का समन्वय कर रहे व्यक्ति के पास आपके लिए नई जानकारी है। कृपया उनसे संपर्क करें। कोई बुकिंग नहीं हुई है।",
  },
} as const;
export type Audience = keyof typeof templates;
export type Language = "en" | "hi";

export function notification(audience: Audience, language: Language) {
  const entry = templates[audience];
  const text = entry[language];
  return {
    text,
    draft: "https://wa.me/?text=" + encodeURIComponent(text),
    // Proposed static templates. Sender, recipient and credentials belong on the server.
    content: {
      type: "template",
      recipient_type: "individual",
      template: {
        name: entry.name,
        language: { code: language, policy: "deterministic" },
      },
    },
  };
}

export type Delivery =
  | { state: "failed" | "unknown" }
  | { state: "submitted" | "sent" | "delivered" | "read"; sid: string };

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function messages(value: unknown): unknown[] {
  const list = record(record(value).whatsapp).messages;
  return Array.isArray(list) ? list : [];
}

// A single-recipient submission is only acknowledged after both response levels agree.
// Missing or ambiguous acknowledgements must never cause an automatic retry.
export function submission(httpStatus: number, body: unknown): Delivery {
  const { http_code, metadata, response } = record(body);
  const meta = record(metadata);
  const list = messages(response);
  const { status, code, data, error_data } = record(list[0]);
  const sid = record(data).sid;
  if (
    (httpStatus >= 400 && httpStatus < 500 && httpStatus !== 408) ||
    (meta.failed === 1 && meta.success === 0) ||
    status === "failure"
  )
    return { state: "failed" };
  if (
    httpStatus !== 202 ||
    http_code !== 202 ||
    meta.total !== 1 ||
    meta.success !== 1 ||
    meta.failed !== 0 ||
    list.length !== 1 ||
    status !== "success" ||
    code !== 202 ||
    error_data != null ||
    typeof sid !== "string" ||
    !sid.trim()
  )
    return { state: "unknown" };
  return { state: "submitted", sid };
}

// Apply only after authentication and account lookup. This parser cannot verify a webhook.
export function applyReceipts(previous: Delivery, body: unknown): Delivery {
  let next = previous;
  for (const raw of messages(body)) {
    if (!("sid" in next) || next.state === "read") break;
    const { callback_type, sid, exo_status_code: code } = record(raw);
    if (
      callback_type !== "dlr" ||
      sid !== next.sid ||
      typeof code !== "number" ||
      !Number.isInteger(code)
    )
      continue;
    if (code === 30003) next = { state: "read", sid };
    else if (next.state === "delivered") continue;
    else if (code === 30002) next = { state: "delivered", sid };
    else if (code === 30001 && next.state === "submitted")
      next = { state: "sent", sid };
    else if ((code >= 30004 && code <= 30041) || code === 30043)
      next = { state: "failed" };
  }
  return next;
}
