import type { BrowserCase } from "./voice/elevenlabs.mts";
import type { BrowserStatus } from "./enquiries";
export const browserStatusMessages: Record<BrowserStatus, string> = {
  ready: "Start a browser demo below. You play the hospital admissions desk while SETU gathers answers for comparison.",
  disabled: "Browser voice is currently switched off on this deployment.",
  origin: "Browser voice is available on the dedicated browser-voice preview.",
  configuration: "Browser voice setup is incomplete on this deployment.",
  limit: "Browser voice is unavailable while its usage settings are being corrected.",
};
export type BrowserStart = {
  id: string;
  conversationId: string;
  token: string;
  variables: BrowserCase;
  language: "en" | "hi";
};
export const browserStates = {
  reserved: "Preparing conversation",
  connected: "Browser conversation",
  processing: "Processing practice answers",
  done: "Practice answers ready",
  failed: "Browser conversation failed",
  uncertain: "Connection unconfirmed",
};
export async function browserRequest<T = unknown>(
  action: string,
  id: string,
  confirm?: string,
): Promise<T> {
  const r = await fetch("/api/browser-voice", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, id, ...(confirm ? { confirm } : {}) }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await r.json().catch(() => null);
  const errors: Record<string, string> = {
    voice_disabled: "Browser voice is not enabled yet.",
    forbidden: "This enquiry isn't available to your account.",
    voice_active:
      "Finish the active conversation, or refresh its status before starting another.",
    voice_quota: "The demo voice limit has been reached.",
    voice_case: "This hospital case could not be prepared.",
    voice_listing: "Couldn’t load this hospital’s details. Try again in a moment. No voice session was started.",
    voice_uncertain:
      "Startup was not confirmed. Refresh status before trying again.",
  };
  if (!r.ok || !body)
    throw new Error(
      errors[body?.error] ||
        "Voice service unavailable. Refresh status before retrying.",
    );
  return body;
}
