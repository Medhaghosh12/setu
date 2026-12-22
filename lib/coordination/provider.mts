import { createHash } from "node:crypto";
import type { Listing, Preferences } from "../enquiries.ts";
import { practiceCase } from "../voice/exotel.mts";
import { reserve, type Actor, type SQL, Rejected } from "./store.mts";

export type Env = (name: string) => string | undefined;
export function exotelAccount(env: Env) {
  // Only the explicitly configured region may receive the credentials.
  const host = env("EXOTEL_API_HOST");
  if (host !== "api.exotel.com" && host !== "api.in.exotel.com") return null;
  const sid = env("EXOTEL_ACCOUNT_SID"),
    key = env("EXOTEL_API_KEY"),
    token = env("EXOTEL_API_TOKEN");
  if (!sid || !/^[A-Za-z0-9_-]+$/.test(sid) || !key || !token) return null;
  return {
    host,
    sid,
    authorization: "Basic " + Buffer.from(key + ":" + token).toString("base64"),
  };
}

export function webhookDigest(env: Env) {
  const digest = env("SETU_WEBHOOK_SHA256");
  if (digest) return /^[a-f0-9]{64}$/.test(digest) ? digest : null;
  // Keep existing function-scoped installations working during rotation.
  const legacy = env("SETU_WEBHOOK_SECRET");
  return legacy && legacy.length >= 32
    ? createHash("sha256").update(legacy).digest("hex")
    : null;
}

export function voiceSettings(env: Env) {
  const account = exotelAccount(env);
  const phone = env("SETU_DEMO_RECIPIENT"),
    caller = env("EXOTEL_EXOPHONE"),
    flow = env("EXOTEL_FLOW_ID");
  const bot = env("EXOTEL_BOT_ID");
  const limit = Number(env("SETU_DAILY_CALL_LIMIT") ?? 10);
  return {
    account,
    phone: phone && /^\+91[6-9]\d{9}$/.test(phone) ? phone : null,
    caller: caller && /^\+?\d{8,15}$/.test(caller) ? caller : null,
    flow: flow && /^[1-9]\d*$/.test(flow) ? flow : null,
    bot: bot && /^[\w-]+$/.test(bot) ? bot : null,
    webhook: !!webhookDigest(env),
    limit: Number.isInteger(limit) && limit >= 1 && limit <= 10 ? limit : null,
  };
}

export function voiceConfig(env: Env, production: boolean) {
  if (!production || env("SETU_LIVE_CALLS_ENABLED") !== "true") return null;
  const { account, phone, caller, flow, bot, webhook, limit } =
    voiceSettings(env);
  if (!account || !phone || !caller || !flow || !bot || !webhook || !limit)
    return null;
  const { sid, authorization, host } = account;
  return {
    phone,
    caller,
    bot,
    limit,
    sid,
    api: `https://${host}/v1/Accounts/${sid}/Calls/`,
    flow: `http://my.exotel.com/${sid}/exoml/start_voice/${flow}`,
    authorization,
  };
}
export type Voice = NonNullable<ReturnType<typeof voiceConfig>>;
export const validSid = (s: unknown): s is string =>
  typeof s === "string" && /^[\w-]{12,96}$/.test(s);

export async function place(
  id: string,
  key: string | undefined,
  send = fetch,
): Promise<Listing | null> {
  if (!key || !/^[\w-]{1,256}$/.test(id)) return null;
  try {
    const response = await send(
      "https://places.googleapis.com/v1/places/" + id,
      {
        headers: {
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask":
            "id,displayName,formattedAddress,attributions,nationalPhoneNumber,googleMapsUri",
        },
        signal: AbortSignal.timeout(3000),
        redirect: "error",
      },
    );
    if (!response.ok) return null;
    const row = await response.json();
    if (row.id !== id || typeof row.displayName?.text !== "string") return null;
    return {
      name: row.displayName.text,
      address:
        typeof row.formattedAddress === "string"
          ? row.formattedAddress
          : undefined,
      phone:
        typeof row.nationalPhoneNumber === "string" &&
        /^[+\d\s()-]{6,30}$/.test(row.nationalPhoneNumber)
          ? row.nationalPhoneNumber
          : undefined,
      maps:
        typeof row.googleMapsUri === "string" &&
        /^https:\/\/(?:(?:www\.)?google\.com\/maps(?:[/?]|$)|maps\.google\.com\/(?:[?]|$)|maps\.app\.goo\.gl\/)/.test(
          row.googleMapsUri,
        )
          ? row.googleMapsUri
          : undefined,
      attribution: row.attributions
        ?.map((a: { provider: string }) => a.provider)
        .filter(Boolean),
    };
  } catch {
    return null;
  }
}

export async function dispatch(
  sql: SQL,
  actor: Actor,
  id: string,
  config: Voice | null,
  send = fetch,
  resolveName: (id: string) => Promise<string | undefined> = async () =>
    undefined,
) {
  if (!config) throw new Rejected("disabled", 403);
  // Verify the selected case before consuming an attempt or placing a paid call.
  // reserve() rechecks permissions and availability atomically after the lookup.
  const [row] = await sql<{
    hospital_type: string | null;
    directory_name: string | null;
    facility_id: string;
    preferences: Preferences;
  }>`select h.hospital_type,h.directory_name,h.facility_id,r.preferences
    from hospital_enquiries h join search_requests r on h.request_id=r.id
    join profiles p on p.id=r.owner_id
    where h.id=${id} and p.id=${actor.id} and (${actor.admin} or p.can_call)
    and r.created_at > now()-interval '1 hour'`;
  if (!row) throw new Rejected("forbidden", 403);
  const name = row.directory_name ?? (await resolveName(row.facility_id));
  if (
    !name ||
    !practiceCase({
      facility: { name },
      request: {
        ...row.preferences,
        hospitalType: row.hospital_type || undefined,
      },
      language: row.preferences.language,
    })
  )
    throw new Rejected("case", 422);
  await reserve(sql, actor, id, config.limit);
  // The only path to the provider takes its destination from server configuration.
  // Never retry a POST. A transport error may still have placed a paid call.
  let state = "uncertain",
    sid: string | null = null;
  try {
    const response = await send(config.api + "connect.json", {
      method: "POST",
      headers: {
        Authorization: config.authorization,
        Accept: "application/json",
      },
      redirect: "error",
      body: new URLSearchParams({
        From: config.phone,
        CallerId: config.caller,
        Url: config.flow,
        TimeLimit: "180",
        TimeOut: "30",
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (response.ok) {
      const raw = await response.text();
      const value = raw.trimStart().startsWith("<")
        ? raw.match(/<Call>\s*<Sid>([\w-]+)<\/Sid>/)?.[1]
        : JSON.parse(raw)?.Call?.Sid;
      if (validSid(value)) {
        sid = value;
        state = "submitted";
      }
    } else if ([400, 401, 403, 404, 422, 429].includes(response.status))
      state = "failed";
  } catch {
    /* ambiguous submission */
  }
  await sql`update call_usage set state=${state},call_sid=${sid},updated_at=now() where enquiry_id=${id} and state='reserved'`;
  if (!sid) throw new Rejected(state, 502);
}

// Reconcile a dropped callback or an unanswered call. The browser cannot set a state.
export async function reconcile(
  sql: SQL,
  actor: Actor,
  request: string,
  config: Voice,
  send = fetch,
) {
  const [row] = await sql<{
    call_sid: string;
  }>`update call_usage c set last_check=now()
 from hospital_enquiries h join search_requests r on h.request_id=r.id
 where c.enquiry_id=h.id and r.owner_id=${actor.id} and r.id=${request}
 and c.state in ('submitted','connected') and c.started_at>now()-interval '10 minutes'
 and c.started_at<now()-interval '30 seconds' and (c.last_check is null or c.last_check<now()-interval '20 seconds')
 returning c.call_sid`;
  if (!row) return;
  const response = await send(config.api + row.call_sid + ".json", {
    headers: { Authorization: config.authorization },
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return;
  const call = (await response.json())?.Call;
  if (
    !call ||
    call.Sid !== row.call_sid ||
    call.AccountSid !== config.sid ||
    !["completed", "no-answer", "busy", "failed"].includes(call.Status)
  )
    return;
  const state = call.Status === "completed" ? "ended" : call.Status;
  await sql`update call_usage set state=${state},updated_at=now() where call_sid=${row.call_sid} and state in ('submitted','connected')`;
}
