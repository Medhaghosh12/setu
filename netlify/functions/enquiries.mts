import type { Context, Config } from "@netlify/functions";
import type { Listing } from "../../lib/enquiries.ts";
import { verifyRequestOrigin } from "@netlify/identity";
import { inspectVoice } from "../../lib/coordination/readiness.mts";
import {
  attachBrowser,
  browserAvailability,
} from "../../lib/coordination/browser-voice.mts";
import { getCare, setCare, favourite } from "../../lib/coordination/care.mts";
import {
  currentActor,
  database,
  env,
  live,
  parse,
  reply,
  failure,
} from "../../lib/coordination/runtime.mts";
import {
  grant,
  addHospital,
  history,
  profile,
  Rejected,
  save,
  uuid,
} from "../../lib/coordination/store.mts";
import {
  dispatch,
  place,
  reconcile,
} from "../../lib/coordination/provider.mts";

export const config: Config = {
  path: "/api/enquiries",
  rateLimit: {
    action: "rate_limit",
    windowSize: 60,
    windowLimit: 45,
    aggregateBy: ["ip", "domain"],
  },
};

export default async function enquiries(req: Request, ctx: Context) {
  try {
    if (req.method !== "GET" && req.method !== "POST")
      return reply({ error: "method" }, 405);
    if (req.method === "POST") {
      try {
        verifyRequestOrigin(req);
      } catch {
        return reply({ error: "origin" }, 403);
      }
    }
    const actor = await currentActor();
    const sql = database();
    const voice = live(req, ctx);
    if (req.method === "GET") {
      const params = new URL(req.url).searchParams;
      const focus = params.get("request");
      const page = Number(params.get("page") ?? 0);
      if (!Number.isSafeInteger(page) || page < 0 || page > 100000)
        throw new Rejected("invalid");
      if (focus !== null && !uuid(focus)) throw new Rejected("invalid");
      const p = await profile(sql, actor.id);
      const searches = await history(
        sql,
        actor.id,
        focus,
        page,
        params.get("favourites") === "1",
      );
      await attachBrowser(sql, actor.id, searches);
      const browser = browserAvailability(env, new URL(req.url).origin);
      const delegated =
        actor.admin && !focus
          ? await sql<{
              id: string;
            }>`select id from profiles where can_call order by created_at desc`
          : [];
      return reply({
        ...actor,
        allowed: actor.admin || p.can_call,
        enabled: !!voice,
        browserEnabled: browser.status === "ready",
        browserStatus: browser.status,
        searches: searches.slice(0, 15),
        more: searches.length > 15,
        delegated: delegated.map((d) => d.id),
      });
    }
    const body = await parse(req);
    const { action, id } = body;
    const exact = (...keys: string[]) =>
      Object.keys(body).sort().join() === ["action", ...keys].sort().join();
    if (action === "profiles" && exact())
      return reply(await getCare(sql, actor.id));
    if (action === "saveProfiles" && exact("settings", "revision", "owner")) {
      if (body.owner !== actor.id) throw new Rejected("forbidden", 403);
      return reply(await setCare(sql, actor.id, body.revision, body.settings));
    }
    if (action === "check" && exact()) {
      if (!actor.admin) throw new Rejected("forbidden", 403);
      return reply(await inspectVoice(env));
    }
    if (action === "save" && exact("receipt", "preferences"))
      return reply({
        id: await save(sql, actor.id, body.receipt, body.preferences),
      });
    if (!uuid(id)) throw new Rejected("invalid");
    if (
      action === "addHospital" &&
      exact("id", "facility") &&
      typeof body.facility === "string" &&
      /^[\w-]{1,256}$/.test(body.facility)
    )
      return reply({ id: await addHospital(sql, actor.id, id, body.facility) });
    if (
      action === "favourite" &&
      exact("id", "selected") &&
      typeof body.selected === "boolean"
    ) {
      await favourite(sql, actor.id, id, body.selected);
      return reply({ ok: true });
    }
    if (
      action === "grant" &&
      exact("id", "allowed") &&
      typeof body.allowed === "boolean"
    ) {
      await grant(sql, actor, id, body.allowed);
      return reply({ ok: true });
    }
    if (
      action === "call" &&
      exact("id", "confirm") &&
      body.confirm === "demo-recipient"
    ) {
      await dispatch(
        sql,
        actor,
        id,
        voice,
        fetch,
        async (facility) =>
          (await place(facility, env("GOOGLE_MAPS_API_KEY")))?.name,
      );
      return reply({ ok: true }, 202);
    }
    if (action === "refresh" && exact("id") && voice) {
      await reconcile(sql, actor, id, voice);
      return reply({ ok: true });
    }
    if (action === "names" && exact("id")) {
      const [request] = await sql<{
        source: string;
        preferences: { _directory?: Record<string, Listing> };
      }>`select source,preferences from search_requests where owner_id=${actor.id} and id=${id}`;
      if (request?.source === "directory") {
        const entries = await sql<{
          id: string;
          facility_id: string;
        }>`select id,facility_id from hospital_enquiries where request_id=${id}`;
        return reply(
          Object.fromEntries(
            entries.map((h) => [
              h.id,
              request.preferences._directory?.[h.facility_id] || null,
            ]),
          ),
        );
      }
      const rows = await sql<{
        id: string;
        facility_id: string;
      }>`select h.id,h.facility_id from hospital_enquiries h join search_requests r
    on r.id=h.request_id where r.owner_id=${actor.id} and r.id=${id} and r.source='google'`;
      return reply(
        Object.fromEntries(
          await Promise.all(
            rows.map(async (h) => [
              h.id,
              await place(h.facility_id, env("GOOGLE_MAPS_API_KEY")),
            ]),
          ),
        ),
      );
    }
    throw new Rejected("invalid");
  } catch (e) {
    return failure(e);
  }
}
