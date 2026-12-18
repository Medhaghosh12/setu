import {
  applyReceipts,
  notification,
  submission,
  type Audience,
  type Delivery,
  type Language,
} from "./whatsapp.mts";

// Offline fixtures only. No network transport or routable numbers.
export function exampleRequest(audience: Audience, language: Language) {
  return {
    whatsapp: {
      messages: [
        {
          from: "demo-sender",
          to: "demo-" + audience,
          content: notification(audience, language).content,
        },
      ],
    },
  };
}

export function startExample(
  audience: Audience,
  language: Language,
  optedIn: boolean,
) {
  if (!optedIn) return null;
  const [message] = exampleRequest(audience, language).whatsapp.messages;
  const sid = "fixture-" + message.content.template.name + "-" + language;
  return submission(202, {
    http_code: 202,
    metadata: { total: 1, success: 1, failed: 0 },
    response: {
      whatsapp: { messages: [{ code: 202, status: "success", data: { sid } }] },
    },
  });
}

export function nextExample(previous: Delivery, fail = false): Delivery {
  if (!("sid" in previous) || previous.state === "read") return previous;
  const codes = { submitted: 30001, sent: 30002, delivered: 30003 };
  return applyReceipts(previous, {
    whatsapp: {
      messages: [
        {
          callback_type: "dlr",
          sid: previous.sid,
          exo_status_code: fail ? 30012 : codes[previous.state],
        },
      ],
    },
  });
}
