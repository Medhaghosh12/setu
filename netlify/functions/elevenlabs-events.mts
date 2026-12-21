import type { Config } from "@netlify/functions";
import { verifyElevenLabs } from "../../lib/coordination/elevenlabs-auth.mts";
import {
  database,
  env,
  reply,
  failure,
} from "../../lib/coordination/runtime.mts";
import { Rejected } from "../../lib/coordination/store.mts";
import { applyBrowserResult } from "../../lib/coordination/browser-voice.mts";
export const config: Config = {
  path: "/api/elevenlabs-events",
  method: "POST",
  rateLimit: {
    action: "rate_limit",
    windowSize: 60,
    windowLimit: 60,
    aggregateBy: ["ip", "domain"],
  },
};
export default async function handle(req: Request) {
  try {
    const secret = env("ELEVENLABS_WEBHOOK_SECRET"),
      signature = req.headers.get("elevenlabs-signature");
    if (req.method !== "POST") throw new Rejected("method", 405);
    if (!secret || !signature) throw new Rejected("unauthorized", 401);
    if (Number(req.headers.get("content-length")) > 524288)
      throw new Rejected("size", 413);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 524288)
      throw new Rejected("size", 413);
    const event = await verifyElevenLabs(raw, signature, secret);
    if (event.type === "post_call_transcription")
      await applyBrowserResult(database(), event.data);
    return reply({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
