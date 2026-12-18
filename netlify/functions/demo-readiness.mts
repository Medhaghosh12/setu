import type { Config, Context } from "@netlify/functions";
import {
  authorizedCheck,
  checkSchema,
  inspectVoice,
} from "../../lib/coordination/readiness.mts";
import { database, env, live, reply } from "../../lib/coordination/runtime.mts";

export const config: Config = {
  path: "/api/demo-readiness",
  method: "POST",
  rateLimit: {
    action: "rate_limit",
    windowSize: 60,
    windowLimit: 6,
    aggregateBy: ["ip", "domain"],
  },
};

export default async function readiness(req: Request, ctx: Context) {
  if (
    req.method !== "POST" ||
    !authorizedCheck(req.headers.get("authorization"), env("SETU_DEPLOY_CHECK"))
  )
    return reply({ error: "unavailable" }, 404);
  const [schema, voice] = await Promise.all([
    Promise.resolve()
      .then(() => checkSchema(database()))
      .catch(() => false),
    inspectVoice(env),
  ]);
  return reply({ schema, voice, enabled: !!live(req, ctx) });
}
