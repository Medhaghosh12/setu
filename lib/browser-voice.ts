import type { BrowserCase } from "./voice/elevenlabs.mts";
import type { BrowserStatus } from "./enquiries";
export const browserStatusMessages: Record<BrowserStatus, string> = {
  ready: "Browser audio is ready. Connect using your microphone and speakers.",
  disabled:
    "Voice practice is currently unavailable. You can still view the questions.",
  origin: "Open voice practice using the shared SETU link.",
  configuration:
    "Voice practice is currently unavailable. You can still view the questions.",
  limit:
    "Voice practice is currently unavailable. You can still view the questions.",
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
  connected: "Conversation in progress",
  processing: "Analysing responses",
  done: "Responses ready",
  failed: "Conversation failed",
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
    voice_disabled: "Voice practice is currently unavailable.",
    forbidden: "This enquiry isn't available to your account.",
    voice_active:
      "Finish the active conversation, or refresh its status before starting another.",
    voice_quota:
      "Voice practice is temporarily unavailable. View the questions or try again later.",
    voice_case: "This hospital case could not be prepared.",
    voice_listing:
      "Couldn’t load this hospital’s details. Try again in a moment. No voice session was started.",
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
