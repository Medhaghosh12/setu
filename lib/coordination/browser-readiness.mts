import type { Env } from "./provider.mts";
import type { SQL } from "./store.mts";
import { browserAvailability } from "./browser-voice.mts";
export async function inspectBrowser(env: Env, sql: SQL, origin: string) {
  const key = env("ELEVENLABS_API_KEY"),
    agent = env("ELEVENLABS_AGENT_ID");
  let schema = false,
    agentStatus: number | null = null;
  let tokenStatus: number | null = null,
    tokenIssued = false;
  let analysisReady = false;
  try {
    const [s] = await sql<{
      ready: boolean;
    }>`select to_regclass('public.browser_voice_sessions') is not null and to_regprocedure('public.reserve_browser_voice(uuid,boolean,uuid,uuid,text,jsonb,integer)') is not null and exists(select 1 from information_schema.columns where table_schema='public' and table_name='hospital_enquiries' and column_name='hospital_type') as ready`;
    schema = s.ready;
  } catch {}
  if (key && agent)
    try {
      const r = await fetch(
        "https://api.elevenlabs.io/v1/convai/agents/" +
          encodeURIComponent(agent),
        {
          headers: { "xi-api-key": key },
          signal: AbortSignal.timeout(8000),
          redirect: "error",
        },
      );
      agentStatus = r.status;
      if (r.ok) {
        const agent = await r.json();
        analysisReady = [
          "emergency",
          "capability",
          "bed",
          "scheme",
          "cashless",
          "approval",
          "practice_valid",
          "deposit",
          "deposit_min",
          "deposit_max",
          "cashless_deposit",
          "ventilator",
          "oxygen",
          "blood",
          "estimated_cost",
        ].every((k) =>
          Object.hasOwn(agent.platform_settings?.data_collection || {}, k),
        );
      }
    } catch {}
  if (
    key &&
    agent &&
    agentStatus === 200 &&
    env("SETU_DEPLOY_TEST_BROWSER_TOKEN") === "true"
  )
    try {
      const r = await fetch(
        "https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=" +
          encodeURIComponent(agent),
        {
          headers: { "xi-api-key": key },
          signal: AbortSignal.timeout(8000),
          redirect: "error",
        },
      );
      tokenStatus = r.status;
      const d = await r.json();
      tokenIssued =
        r.ok &&
        typeof d.token === "string" &&
        !!d.token &&
        typeof d.conversation_id === "string" &&
        !!d.conversation_id;
    } catch {}
  return {
    status: browserAvailability(env, origin).status,
    keyConfigured: !!key,
    agentConfigured: !!agent,
    agentStatus,
    tokenStatus,
    tokenIssued,
    schema,
    analysisReady,
    webhookConfigured: !!env("ELEVENLABS_WEBHOOK_SECRET"),
  };
}
