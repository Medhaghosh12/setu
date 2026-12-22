import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { getDatabase } from "@netlify/database";
import { NetlifyDB } from "@netlify/database-dev";
import {
  browserConfig,
  browserAvailability,
  startBrowser,
  applyBrowserResult,
  attachBrowser,
  reconcileBrowser,
  browserSignal,
} from "../lib/coordination/browser-voice.mts";
import { verifyElevenLabs } from "../lib/coordination/elevenlabs-auth.mts";
import { browserCase, collect } from "../lib/voice/elevenlabs.mts";
import { profile, history, reserve } from "../lib/coordination/store.mts";
import type { Preferences } from "../lib/enquiries.ts";

const p: Preferences = {
  context: "Chest pain",
  specialty: "Cardiology",
  bed: "ICU bed",
  coverage: "Ayushman Bharat PM-JAY",
  language: "English",
  patientName: "Fixture Patient",
  patientAge: 0,
  support: ["Oxygen support", "Ventilator support", "Blood availability"],
};
const env: Record<string, string> = {
  ELEVENLABS_API_KEY: "fixture",
  ELEVENLABS_AGENT_ID: "fixture-agent",
  SETU_BROWSER_VOICE_ENABLED: "true",
  SETU_BROWSER_VOICE_ALLOWED_ORIGINS: "https://setu.invalid",
  SETU_BROWSER_VOICE_DAILY_LIMIT: "10",
};
const config = browserConfig((k) => env[k], "https://setu.invalid")!;
const fields = (v: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(v).map(([k, value]) => [k, { value }]));
const report = (
  conversation: string,
  variables: unknown,
  values: Record<string, unknown>,
) => ({
  agent_id: config.agent,
  conversation_id: conversation,
  status: "done",
  conversation_initiation_client_data: { dynamic_variables: variables },
  analysis: {
    data_collection_results: fields({ practice_valid: "yes", ...values }),
  },
});

test("browser config denies unapproved origins and extraction preserves uncertainty", () => {
  assert.equal(
    browserAvailability((k) => env[k], "https://setu.invalid").status,
    "ready",
  );
  assert.equal(
    browserAvailability((k) => env[k], "https://other.invalid").status,
    "origin",
  );
  assert.equal(
    browserAvailability(
      (k) => (k === "ELEVENLABS_API_KEY" ? undefined : env[k]),
      "https://setu.invalid",
    ).status,
    "configuration",
  );
  assert.equal(
    browserAvailability(
      (k) => (k === "SETU_BROWSER_VOICE_DAILY_LIMIT" ? "-1" : env[k]),
      "https://setu.invalid",
    ).status,
    "limit",
  );
  assert.equal(
    browserConfig(
      (k) => (k === "SETU_BROWSER_VOICE_DAILY_LIMIT" ? "0" : env[k]),
      "https://setu.invalid",
    )?.limit,
    0,
  );
  assert.equal(
    browserConfig((k) => env[k], "https://other.invalid"),
    null,
  );
  assert.equal(
    browserConfig(
      (k) => (k === "SETU_BROWSER_VOICE_ENABLED" ? "false" : env[k]),
      "https://setu.invalid",
    ),
    null,
  );
  assert.equal(browserCase("Bad {{instructions}}", p), null);
  for (const name of [
    "Fortis Hospital - Yeshwanthpur | Multispeciality Hospital in Bengaluru.",
    "Fixture Hospital | Emergency & ICU",
    "Fixture Hospital: Trauma Centre",
    "Fixture Hospital — " + "Branch services ".repeat(8),
  ]) {
    assert.equal(browserCase(name, p)?.hospital_name, name.trim());
  }
  for (const name of [
    "Bad\nhospital",
    "<script>Hospital</script>",
    "H".repeat(301),
  ])
    assert.equal(browserCase(name, p), null);
  assert.deepEqual(collect(fields({ emergency: "yes" }), p).answers, {});
  const result = collect(
    fields({
      practice_valid: "yes",
      emergency: "yes",
      bed: "no",
      scheme: "yes",
      cashless: "yes",
      approval: "unknown",
      deposit: 10000,
      cashless_deposit: "unknown",
    }),
    p,
  );
  assert.deepEqual(result.answers, {
    emergency: "yes",
    bed: "no",
    scheme: "yes",
    cashless: "yes",
    deposit: 10000,
  });
  assert.deepEqual(
    collect(
      fields({ practice_valid: "yes", deposit_min: 5000, deposit_max: 9000 }),
      p,
    ).range,
    { min: 5000, max: 9000 },
  );
  assert.equal(
    collect(
      fields({ practice_valid: "yes", deposit_min: 9000, deposit_max: 5000 }),
      p,
    ).range,
    null,
  );
  assert.equal(
    collect(fields({ practice_valid: "yes", deposit: -1 }), p).answers.deposit,
    undefined,
  );
  assert.equal(
    collect(fields({ practice_valid: "yes", scheme: "yes" }), {
      ...p,
      coverage: "",
    }).answers.scheme,
    undefined,
  );
});

test("ElevenLabs signatures reject tampering, invalid and future timestamps", async () => {
  const raw = JSON.stringify({
      type: "post_call_transcription",
      data: { conversation_id: "fixture" },
    }),
    secret = "fixture-signing-secret";
  const stamp = String(Math.floor(Date.now() / 1000));
  const sign = (body: string, time = stamp) =>
    "t=" +
    time +
    ",v0=" +
    createHmac("sha256", secret)
      .update(time + "." + body)
      .digest("hex");
  assert.equal(
    (await verifyElevenLabs(raw, sign(raw), secret)).data.conversation_id,
    "fixture",
  );
  await assert.rejects(() => verifyElevenLabs(raw + " ", sign(raw), secret));
  await assert.rejects(() =>
    verifyElevenLabs(raw, sign(raw, String(Number(stamp) + 600)), secret),
  );
  await assert.rejects(() => verifyElevenLabs(raw, sign(raw, "NaN"), secret));
  await assert.rejects(() => verifyElevenLabs(raw, null, secret));
});

test("separate hospitals, ownership, active leases, late reports and provider recovery", async (t) => {
  const db = new NetlifyDB({ logger: () => {} });
  const { sql, pool } = getDatabase({ connectionString: await db.start() });
  t.after(async () => {
    await pool.end();
    await db.stop();
  });
  await db.applyMigrations("netlify/database/migrations");
  const owner = randomUUID(),
    other = randomUUID(),
    request = randomUUID(),
    a = randomUUID(),
    b = randomUUID();
  await profile(sql, owner);
  await profile(sql, other);
  await sql`insert into search_requests(id,owner_id,source,preferences) values(${request},${owner},'directory',${JSON.stringify(p)}::jsonb)`;
  await sql`insert into hospital_enquiries(id,request_id,position,facility_id,directory_name) values(${a},${request},1,'a','Lakeview Medical Centre'),(${b},${request},2,'b','River Hospital')`;
  let count = 0;
  const send: typeof fetch = async () =>
    Response.json({
      token: "fixture-token",
      conversation_id: "fixture-conversation-" + ++count,
    });
  const actor = { id: owner, admin: false };
  await sql`update hospital_enquiries set directory_name=null where id=${a}`;
  await assert.rejects(
    () => startBrowser(sql, actor, a, config, send, async () => undefined),
    /voice_listing/,
  );
  assert.equal(
    count,
    0,
    "a failed listing lookup must not request a provider session",
  );
  await sql`update hospital_enquiries set directory_name='Lakeview Medical Centre' where id=${a}`;
  await assert.rejects(() => reserve(sql, actor, a, 10), /forbidden/);
  await assert.rejects(
    () => startBrowser(sql, { id: other, admin: true }, a, config, send),
    /forbidden/,
  );
  const [unauthorised] = await sql<{
    status: string;
  }>`select reserve_browser_voice(${other},true,${a},${randomUUID()},${config.agent},'{}'::jsonb,10) as status`;
  assert.equal(unauthorised.status, "forbidden");
  const first = await startBrowser(sql, actor, a, config, send);
  assert.equal(first.variables.hospital_name, "Lakeview Medical Centre");
  assert.equal(first.variables.patient_name, "Fixture Patient");
  assert.equal(first.variables.patient_age, "0");
  const concurrent = await Promise.allSettled([
    startBrowser(sql, actor, a, config, send),
    startBrowser(sql, actor, b, config, send),
  ]);
  assert.ok(concurrent.every((r) => r.status === "rejected"));
  assert.equal(count, 1);
  assert.equal(
    await browserSignal(sql, { id: other, admin: true }, first.id, "ended"),
    false,
  );
  await browserSignal(sql, actor, first.id, "ended");
  await applyBrowserResult(sql, {
    agent_id: config.agent,
    conversation_id: first.conversationId,
    status: "processing",
  });
  const second = await startBrowser(sql, actor, b, config, send);
  await applyBrowserResult(
    sql,
    report(second.conversationId, second.variables, {
      bed: "no",
      deposit_min: 12000,
      deposit_max: 18000,
      oxygen: "no",
      ventilator: "no",
      blood: "unknown",
      estimated_cost: 40000,
    }),
  );
  await applyBrowserResult(
    sql,
    report(first.conversationId, first.variables, {
      bed: "yes",
      deposit: 10000,
      scheme: "yes",
      cashless: "yes",
      oxygen: "yes",
      ventilator: "yes",
      blood: "yes",
      estimated_cost: 50000,
    }),
  );
  const searches = await history(sql, owner, request);
  await attachBrowser(sql, owner, searches);
  assert.equal(searches[0].items[0].browser?.answers?.bed, "yes");
  assert.equal(searches[0].items[1].browser?.answers?.bed, "no");
  assert.equal(searches[0].items[0].browser?.answers?.oxygen, "yes");
  assert.equal(searches[0].items[1].browser?.answers?.oxygen, "no");
  assert.equal(searches[0].items[1].browser?.answers?.blood, undefined);
  assert.equal(searches[0].items[0].browser?.answers?.estimated_cost, 50000);
  assert.equal(searches[0].items[1].browser?.answers?.estimated_cost, 40000);
  assert.deepEqual(searches[0].items[1].browser?.range, {
    min: 12000,
    max: 18000,
  });
  await applyBrowserResult(
    sql,
    report(first.conversationId, first.variables, { bed: "no" }),
  );
  const [stored] = await sql<{
    answers: { bed: string };
  }>`select answers from browser_voice_sessions where id=${first.id}`;
  assert.equal(stored.answers.bed, "yes");
  const retry = await startBrowser(sql, actor, a, config, send);
  await applyBrowserResult(
    sql,
    report(
      retry.conversationId,
      { ...retry.variables, hospital_name: "Other Hospital" },
      { bed: "yes" },
    ),
  );
  const [invalid] = await sql<{
    state: string;
    answers: unknown;
  }>`select state,answers from browser_voice_sessions where id=${retry.id}`;
  assert.equal(invalid.state, "failed");
  assert.equal(invalid.answers, null);
  const recovered = await startBrowser(sql, actor, a, config, send);
  await reconcileBrowser(sql, actor, recovered.id, config, async () =>
    Response.json(
      report(recovered.conversationId, recovered.variables, { bed: "no" }),
    ),
  );
  const [done] = await sql<{
    state: string;
  }>`select state from browser_voice_sessions where id=${recovered.id}`;
  assert.equal(done.state, "done");
  const [capped] = await sql<{
    status: string;
  }>`select reserve_browser_voice(${owner},false,${a},${randomUUID()},${config.agent},'{}'::jsonb,1) as status`;
  assert.equal(capped.status, "voice_quota");
  for (let attempt = 0; attempt < 22; attempt++) {
    const next = await startBrowser(
      sql,
      actor,
      a,
      { ...config, limit: 0 },
      send,
    );
    await applyBrowserResult(
      sql,
      report(next.conversationId, next.variables, { bed: "no" }),
    );
  }
  let accessed = false;
  await reconcileBrowser(
    sql,
    { id: other, admin: true },
    second.id,
    config,
    async () => {
      accessed = true;
      throw Error("unexpected");
    },
  );
  assert.equal(accessed, false);
  await assert.rejects(
    () =>
      startBrowser(sql, actor, a, { ...config, limit: 0 }, async () => {
        throw new Error("timeout");
      }),
    /voice_uncertain/,
  );
  const [uncertain] = await sql<{
    state: string;
  }>`select state from browser_voice_sessions where owner_id=${owner} order by created_at desc limit 1`;
  assert.equal(uncertain.state, "uncertain");
});
