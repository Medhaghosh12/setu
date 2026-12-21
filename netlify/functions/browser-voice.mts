import type { Config } from "@netlify/functions";
import { verifyRequestOrigin } from "@netlify/identity";
import {
  database,
  currentActor,
  env,
  parse,
  reply,
  failure,
} from "../../lib/coordination/runtime.mts";
import { uuid, Rejected } from "../../lib/coordination/store.mts";
import {
  browserConfig,
  startBrowser,
  browserSignal,
  reconcileBrowser,
} from "../../lib/coordination/browser-voice.mts";
import { place } from "../../lib/coordination/provider.mts";
export const config: Config = {
  path: "/api/browser-voice",
  method: "POST",
  rateLimit: {
    action: "rate_limit",
    windowSize: 60,
    windowLimit: 20,
    aggregateBy: ["ip", "domain"],
  },
};
export default async function handle(req: Request) {
  try {
    if (req.method !== "POST") throw new Rejected("method", 405);
    try {
      verifyRequestOrigin(req);
    } catch {
      throw new Rejected("origin", 403);
    }
    const actor = await currentActor(),
      sql = database();
    const body = await parse(req),
      { action, id } = body;
    if (!uuid(id)) throw new Rejected("invalid");
    const settings = browserConfig(env, new URL(req.url).origin);
    if (
      action === "start" &&
      body.confirm === "browser-roleplay" &&
      Object.keys(body).length === 3
    ) {
      return reply(
        await startBrowser(
          sql,
          actor,
          id,
          settings,
          fetch,
          async (facility) =>
            (await place(facility, env("GOOGLE_MAPS_API_KEY")))?.name,
        ),
        201,
      );
    }
    if (Object.keys(body).length !== 2) throw new Rejected("invalid");
    if (action === "connected" || action === "ended") {
      await browserSignal(sql, actor, id, action);
      return reply({ ok: true });
    }
    if (action === "reconcile") {
      await reconcileBrowser(sql, actor, id, settings);
      return reply({ ok: true });
    }
    throw new Rejected("invalid");
  } catch (error) {
    return failure(error);
  }
}
