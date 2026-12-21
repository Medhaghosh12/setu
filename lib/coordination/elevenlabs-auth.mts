import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { Rejected } from "./store.mts";
export async function verifyElevenLabs(
  raw: string,
  signature: string | null,
  secret: string | undefined,
) {
  if (!signature || !secret) throw new Rejected("unauthorized", 401);
  const stamp = signature
    .split(",")
    .find((v) => v.startsWith("t="))
    ?.slice(2);
  const seconds = Number(stamp);
  if (
    !stamp ||
    !Number.isFinite(seconds) ||
    !Number.isInteger(seconds) ||
    seconds * 1000 > Date.now() + 60000 ||
    seconds * 1000 < Date.now() - 1800000
  )
    throw new Rejected("unauthorized", 401);
  try {
    return await new ElevenLabsClient({
      apiKey: "webhook-verification",
    }).webhooks.constructEvent(raw, signature, secret);
  } catch {
    throw new Rejected("unauthorized", 401);
  }
}
