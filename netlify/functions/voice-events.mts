import type { Config } from "@netlify/functions";
import {
  database,
  env,
  parse,
  reply,
  failure,
} from "../../lib/coordination/runtime.mts";
import { place, webhookDigest } from "../../lib/coordination/provider.mts";
import { authenticate, end, event } from "../../lib/coordination/events.mts";

export const config: Config = {
  path: "/api/voice-events",
  method: "POST",
  rateLimit: {
    action: "rate_limit",
    windowSize: 60,
    windowLimit: 60,
    aggregateBy: ["ip", "domain"],
  },
};
export default async function webhook(req: Request) {
  try {
    authenticate(req.headers.get("authorization"), webhookDigest(env));
    const bot = env("EXOTEL_BOT_ID");
    if (!bot) return reply(end);
    const body = await parse(req, 131072);
    try {
      const result = await event(
        database(),
        { bot },
        body,
        async (id) => (await place(id, env("GOOGLE_MAPS_API_KEY")))?.name,
      );
      return reply(result);
    } catch (e) {
      if (body.session_state === "session_start") return reply(end);
      throw e;
    }
  } catch (e) {
    return failure(e);
  }
}
