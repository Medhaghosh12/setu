import { googleProvider, MapsFailure } from "../../lib/discovery/google.mts";
import { discover } from "../../lib/discovery/engine.mts";
import { suggestDirectory } from "../../lib/discovery/directory.mts";
import { plans, SearchFailure } from "../../lib/discovery/types.ts";

export const config = {
  path: "/api/discovery",
  rateLimit: {
    action: "rate_limit",
    windowLimit: 45,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export default async function discovery(request: Request) {
  if (request.method === "GET")
    return reply({ maps: Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim()) });
  if (request.method !== "POST") return reply({ error: "method" }, 405);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply({ error: "invalid" }, 415);
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return reply({ error: "invalid" }, 403);
  let data;
  try {
    if (Number(request.headers.get("content-length")) > 2048)
      return reply({ error: "invalid" }, 413);
    const body = await request.text();
    if (body.length > 2048) return reply({ error: "invalid" }, 413);
    data = JSON.parse(body);
  } catch {
    return reply({ error: "invalid" }, 400);
  }
  if (
    !data ||
    typeof data !== "object" ||
    Object.keys(data).some(
      (k) =>
        ![
          "action",
          "location",
          "plan",
          "preference",
          "directoryOnly",
          "expanded",
          "radiusM",
          "shortlistSize",
        ].includes(k),
    )
  )
    return reply({ error: "invalid" }, 400);
  const {
    action,
    location,
    plan = "",
    preference = "",
    directoryOnly = false,
    expanded = false,
    radiusM,
    shortlistSize,
  } = data;
  if (
    !["suggest", "search"].includes(action) ||
    typeof location !== "string" ||
    location.trim().length < 3 ||
    location.length > 150 ||
    typeof directoryOnly !== "boolean" ||
    typeof expanded !== "boolean" ||
    (shortlistSize !== undefined && shortlistSize !== 2) ||
    (radiusM !== undefined &&
      (!Number.isInteger(radiusM) || radiusM < 7500 || radiusM > 50000)) ||
    !(plan === "" || plans.includes(plan)) ||
    !(
      typeof preference === "string" &&
      (["", "Government / charitable first", "Private first"].includes(
        preference,
      ) ||
        (preference.split("|").length <= 4 &&
          preference
            .split("|")
            .every((v: string) =>
              ["Government", "Charitable", "Private", "Nursing homes"].includes(
                v,
              ),
            )))
    )
  )
    return reply({ error: "invalid" }, 400);
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  const provider =
    key && !directoryOnly ? googleProvider(key, request.signal) : undefined;
  try {
    if (action === "suggest") {
      const options = provider
        ? await provider.suggest(location.trim())
        : await suggestDirectory(location.trim());
      return reply({ source: provider ? "google" : "directory", options });
    }
    const result = await discover(
      { location: location.trim(), plan, preference, expanded, radiusM },
      provider,
    );
    if (
      result.results.length &&
      request.headers.get("X-Setu-Shortlist") === "1"
    ) {
      try {
        const { currentActor, database } =
          await import("../../lib/coordination/runtime.mts");
        const { issue, profile } =
          await import("../../lib/coordination/store.mts");
        const actor = await currentActor();
        const { signing_key } = await profile(database(), actor.id);
        return reply({
          ...result,
          receipt: issue(result, signing_key, shortlistSize),
        });
      } catch {
        // Account service outages must never block emergency discovery.
      }
    }
    return reply(result);
  } catch (e) {
    if (e instanceof MapsFailure)
      return reply(
        { error: e.code, service: e.service, reason: e.reason },
        503,
      );
    const code =
      e instanceof SearchFailure ? e.code : provider ? "provider" : "directory";
    return reply(
      { error: code },
      ["ambiguous", "location", "address_required", "india"].includes(code)
        ? 422
        : 503,
    );
  }
}
