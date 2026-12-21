import { randomUUID } from "node:crypto";
import { type Actor, type SQL, Rejected, uuid } from "./store.mts";
import {
  browserCase,
  collect,
  record,
  type BrowserCase,
} from "../voice/elevenlabs.mts";
import type {
  Preferences,
  Saved,
  BrowserSession,
  BrowserStatus,
} from "../enquiries.ts";
import type { Env } from "./provider.mts";
export function browserAvailability(
  env: Env,
  origin: string,
): {
  status: BrowserStatus;
  config: { key: string; agent: string; limit: number } | null;
} {
  const origins = (env("SETU_BROWSER_VOICE_ALLOWED_ORIGINS") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const key = env("ELEVENLABS_API_KEY"),
    agent = env("ELEVENLABS_AGENT_ID");
  // Zero disables SETU's daily cap; authentication and active leases still apply.
  const limit = Number(env("SETU_BROWSER_VOICE_DAILY_LIMIT") || 0);
  if (env("SETU_BROWSER_VOICE_ENABLED") !== "true")
    return { status: "disabled", config: null };
  if (!origins.includes(origin)) return { status: "origin", config: null };
  if (!key || !agent) return { status: "configuration", config: null };
  if (!Number.isSafeInteger(limit) || limit < 0 || limit > 2147483647)
    return { status: "limit", config: null };
  return { status: "ready", config: { key, agent, limit } };
}
export function browserConfig(env: Env, origin: string) {
  return browserAvailability(env, origin).config;
}
type Config = NonNullable<ReturnType<typeof browserConfig>>;
type Session = {
  hospital_type?: string | null;
  id: string;
  enquiry_id: string;
  owner_id: string;
  agent_id: string;
  conversation_id: string | null;
  case_data: BrowserCase;
  state: BrowserSession["state"];
  created_at: string;
  last_check: string | null;
  preferences: Preferences;
};
async function provider(
  path: string,
  config: Pick<Config, "key">,
  send = fetch,
) {
  const r = await send("https://api.elevenlabs.io/v1/convai/" + path, {
    headers: { "xi-api-key": config.key },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!r.ok)
    throw new Rejected(
      r.status === 429 ? "voice_quota" : "voice_provider",
      503,
    );
  return r.json();
}
export async function startBrowser(
  sql: SQL,
  actor: Actor,
  enquiry: string,
  config: Config | null,
  send = fetch,
  resolveName: (id: string) => Promise<string | undefined> = async () =>
    undefined,
) {
  if (!config) throw new Rejected("voice_disabled", 503);
  if (!uuid(enquiry)) throw new Rejected("invalid");
  const [h] = await sql<{
    preferences: Preferences;
    hospital_type: string | null;
    directory_name: string | null;
    facility_id: string;
  }>`select h.hospital_type,r.preferences,h.directory_name,h.facility_id from hospital_enquiries h join search_requests r on r.id=h.request_id where h.id=${enquiry} and r.owner_id=${actor.id}`;
  if (!h) throw new Rejected("forbidden", 403);
  const name = h.directory_name || (await resolveName(h.facility_id));
  if (!name) throw new Rejected("voice_listing", 503);
  const data = browserCase(name, h.preferences, h.hospital_type || undefined);
  if (!data) throw new Rejected("voice_case", 400);
  const id = randomUUID();
  // Lock and quota check live inside the database function across all instances.
  const [slot] = await sql<{
    status: string;
  }>`select reserve_browser_voice(${actor.id},${actor.admin},${enquiry},${id},${config.agent},${JSON.stringify(data)}::jsonb,${config.limit}) as status`;
  if (slot.status !== "reserved")
    throw new Rejected(slot.status, slot.status === "forbidden" ? 403 : 429);
  let remote: { token: string; conversation_id: string };
  try {
    const raw = record(
      await provider(
        "conversation/token?agent_id=" + encodeURIComponent(config.agent),
        config,
        send,
      ),
    );
    if (
      typeof raw.token !== "string" ||
      !raw.token ||
      typeof raw.conversation_id !== "string" ||
      !raw.conversation_id
    )
      throw new Error("invalid");
    remote = { token: raw.token, conversation_id: raw.conversation_id };
  } catch {
    await sql`update browser_voice_sessions set state='uncertain',error='voice_start',updated_at=now() where id=${id}`;
    throw new Rejected("voice_uncertain", 503);
  }
  // Do not hand out credentials if the authoritative binding cannot be saved.
  await sql`update browser_voice_sessions set conversation_id=${remote.conversation_id},updated_at=now() where id=${id} and state='reserved'`;
  return {
    id,
    conversationId: remote.conversation_id,
    token: remote.token,
    variables: data,
    language: h.preferences.language === "Hindi" ? "hi" : "en",
  };
}
export async function browserSignal(
  sql: SQL,
  actor: Actor,
  id: string,
  signal: "connected" | "ended",
) {
  const [row] =
    await sql`update browser_voice_sessions set state=${signal === "connected" ? "connected" : "processing"},updated_at=now()
 where id=${id} and owner_id=${actor.id} and conversation_id is not null and
 ((${signal}='connected' and state='reserved') or (${signal}='ended' and state in ('reserved','connected'))) returning id`;
  return !!row;
}
export async function applyBrowserResult(sql: SQL, body: unknown) {
  const data = record(body);
  if (
    typeof data.conversation_id !== "string" ||
    typeof data.agent_id !== "string"
  )
    throw new Rejected("invalid");
  const [session] =
    await sql<Session>`select s.*,h.hospital_type,r.preferences from browser_voice_sessions s join hospital_enquiries h on h.id=s.enquiry_id join search_requests r on r.id=h.request_id where s.conversation_id=${data.conversation_id} and s.agent_id=${data.agent_id}`;
  if (!session) return;
  if (session.state === "done" || session.state === "failed") return;
  if (data.status === "processing") {
    await sql`update browser_voice_sessions set state='processing',active=false,updated_at=now() where id=${session.id} and state not in ('done','failed')`;
    return;
  }
  if (data.status === "failed") {
    await sql`update browser_voice_sessions set state='failed',active=false,error='voice_provider',updated_at=now() where id=${session.id} and state not in ('done','failed')`;
    return;
  }
  if (data.status !== "done") return;
  const client = record(data.conversation_initiation_client_data);
  const variables = record(client.dynamic_variables);
  if (
    !Object.entries(session.case_data).every(([k, v]) => variables[k] === v)
  ) {
    await sql`update browser_voice_sessions set state='failed',active=false,error='voice_case',updated_at=now() where id=${session.id} and state not in ('done','failed')`;
    return;
  }
  const { answers, range } = collect(
    record(data.analysis).data_collection_results,
    session.preferences,
    session.hospital_type || undefined,
  );
  await sql`update browser_voice_sessions set state='done',active=false,answers=${JSON.stringify(answers)}::jsonb,deposit_range=${range ? JSON.stringify(range) : null}::jsonb,updated_at=now() where id=${session.id} and state not in ('done','failed')`;
}
export async function reconcileBrowser(
  sql: SQL,
  actor: Actor,
  id: string,
  config: Config | null,
  send = fetch,
) {
  if (!config) throw new Rejected("voice_disabled", 503);
  const [s] =
    await sql<Session>`update browser_voice_sessions set last_check=now()
 where id=${id} and owner_id=${actor.id} and conversation_id is not null and state not in ('done','failed')
 and (last_check is null or last_check<now()-interval '15 seconds') returning *`;
  if (s) {
    await applyBrowserResult(
      sql,
      await provider(
        "conversations/" + encodeURIComponent(s.conversation_id!),
        config,
        send,
      ),
    );
  }
}
export async function attachBrowser(
  sql: SQL,
  owner: string,
  searches: Saved[],
) {
  if (!searches.length) return;
  const ids = searches.map((s) => s.id);
  const rows = await sql<
    BrowserSession & { enquiry_id: string }
  >`select distinct on (s.enquiry_id) s.id,s.enquiry_id,s.state,s.answers,s.deposit_range as range,s.updated_at as updated,
 case when s.lease_until<now() and s.active then true else false end as stale
 from browser_voice_sessions s join hospital_enquiries h on h.id=s.enquiry_id
 where s.owner_id=${owner} and h.request_id=any(${ids}::uuid[]) order by s.enquiry_id,s.created_at desc,s.id desc`;
  const byId = new Map(rows.map((r) => [r.enquiry_id, r]));
  for (const search of searches)
    for (const item of search.items) item.browser = byId.get(item.id);
}
