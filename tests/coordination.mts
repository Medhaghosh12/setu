import assert from "node:assert/strict";
import { test } from "node:test";
import { getDatabase } from "@netlify/database";
import { NetlifyDB } from "@netlify/database-dev";
import { createHash, randomUUID } from "node:crypto";
import { getCare, setCare, favourite } from "../lib/coordination/care.mts";
import { blankPerson, validSettings } from "../lib/care.ts";
import {
  authorizedCheck,
  checkSchema,
  inspectVoice,
} from "../lib/coordination/readiness.mts";
import {
  save,
  issue,
  grant,
  history,
  profile,
  reserve,
  addHospital,
} from "../lib/coordination/store.mts";
import {
  dispatch,
  voiceConfig,
  webhookDigest,
  reconcile,
} from "../lib/coordination/provider.mts";
import {
  authenticate,
  answers,
  event,
  end,
} from "../lib/coordination/events.mts";
import { type Preferences } from "../lib/enquiries.ts";
import handler from "../netlify/functions/enquiries.mts";
import type { Context } from "@netlify/functions";
import type { Discovery } from "../lib/discovery/types.ts";

const config: Record<string, string> = {
  EXOTEL_API_HOST: "api.in.exotel.com",
  EXOTEL_ACCOUNT_SID: "demo",
  EXOTEL_API_KEY: "key",
  EXOTEL_API_TOKEN: "token",
  SETU_DEMO_RECIPIENT: "+919000000000",
  EXOTEL_EXOPHONE: "08000000000",
  EXOTEL_FLOW_ID: "123",
  EXOTEL_BOT_ID: "test",
  SETU_WEBHOOK_SECRET: randomUUID(),
  SETU_LIVE_CALLS_ENABLED: "true",
};
const voice = voiceConfig((k) => config[k], true)!;
test("Singapore is explicit and no API credentials go to a caller-supplied host", async () => {
  const at = (host: string) => (k: string) =>
    k === "EXOTEL_API_HOST" ? host : config[k];
  const sg = at("api.exotel.com");
  const origins: string[] = [];
  const report = await inspectVoice(sg, async (url) => {
    origins.push(new URL(String(url)).origin);
    return new Response(null, { status: 401 });
  });
  assert.equal(report.region, "Singapore");
  assert.deepEqual(origins, [
    "https://api.exotel.com",
    "https://api.exotel.com",
  ]);
  assert.equal(
    voiceConfig(sg, true)?.api,
    "https://api.exotel.com/v1/Accounts/demo/Calls/",
  );
  for (const host of [
    "",
    "api.exotel.com.other.invalid",
    "api.exotel.com/foo",
    "https://api.exotel.com",
  ]) {
    assert.equal(voiceConfig(at(host), true), null);
    assert.equal(
      (await inspectVoice(at(host), async () => assert.fail())).inventory,
      "unconfigured",
    );
  }
});

test("Care profiles are optional, strictly bounded, account-owned and revision checked", async (t) => {
  const db = new NetlifyDB({ logger: () => {} });
  const { sql, pool } = getDatabase({ connectionString: await db.start() });
  t.after(async () => {
    await pool.end();
    await db.stop();
  });
  await db.applyMigrations("./netlify/database/migrations");
  const id = randomUUID(),
    other = randomUUID();
  const person = {
    ...blankPerson("Father"),
    label: "Baba",
    coverage: "Swasthya Sathi",
    language: "Hindi",
  };
  const settings = {
    people: [blankPerson("Myself"), person],
    updates: "Ask me on WhatsApp",
  };
  const initial = await getCare(sql, id);
  assert.equal(initial.revision, 0);
  assert.deepEqual(initial.settings.people, []);
  assert.ok(validSettings(settings));
  for (const value of [
    null,
    { ...settings, admin: true },
    { ...settings, updates: "send" },
    { ...settings, people: [person, person] },
    { ...settings, people: [blankPerson("Myself"), blankPerson("Myself")] },
    ...[
      { label: "123456789" },
      { label: "<script>" },
      { language: "none" },
      { coverage: "unknown" },
      { phone: "test" },
      { ownership: "none" },
    ].map((extra) => ({ ...settings, people: [{ ...person, ...extra }] })),
  ]) {
    await assert.rejects(setCare(sql, id, 0, value), /care/);
  }
  await setCare(sql, id, 0, settings);
  assert.deepEqual((await getCare(sql, id)).settings, settings);
  assert.deepEqual((await getCare(sql, other)).settings, initial.settings);
  await assert.rejects(setCare(sql, id, 0, initial.settings), /conflict/);
  const changed = await setCare(sql, id, 1, initial.settings);
  assert.equal(changed.revision, 2);
  assert.deepEqual((await getCare(sql, id)).settings, initial.settings);
  const { signing_key } = await profile(sql, id);
  for (let i = 0; i < 17; i++)
    await save(sql, id, issue(discovery, signing_key), preferences);
  const first = await history(sql, id, null);
  const older = await history(sql, id, null, 1);
  assert.equal(first.length, 16);
  assert.equal(older.length, 2);
  assert.equal(first[15].id, older[0].id);
  const hid = older[1].items[0].id;
  await assert.rejects(favourite(sql, other, hid, true), /forbidden/);
  await favourite(sql, id, hid, true);
  const starred = await history(sql, id, null, 0, true);
  assert.equal(starred.length, 1);
  assert.equal(starred[0].items[0].favourite, true);
  assert.deepEqual(await history(sql, other, null, 0, true), []);
  await favourite(sql, id, hid, false);
  assert.deepEqual(await history(sql, id, null, 0, true), []);
});
const preferences: Preferences = {
  context: "Chest pain",
  specialty: "Cardiology",
  bed: "ICU bed",
  coverage: "Ayushman Bharat PM-JAY",
  language: "English",
};
const discovery: Discovery = {
  source: "directory",
  location: "omit patient location",
  plan: "",
  found: 5,
  results: Array.from({ length: 5 }, (_, i) => ({
    id: String(i),
    name: "Lakeview " + i,
    address: "private",
    phone: "never dial",
    pin: "",
    area: "",
    owner: "",
    scope: "pin" as const,
  })),
};

test("Read-only checks expire and never return Exotel identities or credentials", async () => {
  const token = "a".repeat(64);
  const digest = createHash("sha256").update(token).digest("hex");
  const header = "Bearer " + token;
  const credential = "1000." + digest;
  assert.equal(authorizedCheck(header, credential, 1000), true);
  assert.equal(authorizedCheck(null, credential, 1001), false);
  assert.equal(authorizedCheck(header, undefined, 1001), false);
  assert.equal(authorizedCheck(header, credential, 999), false);
  assert.equal(authorizedCheck(header, credential, 601000), false);
  assert.equal(
    authorizedCheck("Bearer " + "f".repeat(64), credential, 1200),
    false,
  );
  const env = (k: string) => config[k];
  const result = await inspectVoice(env, async (url, init) => {
    assert.equal(init?.method, "GET");
    assert.match(
      String(url),
      /^https:\/\/api\.in\.exotel\.com\/v2_beta\/Accounts\/demo\/IncomingPhoneNumbers\?/,
    );
    assert.equal(init?.redirect, "error");
    assert.equal(init?.body, undefined);
    return Response.json({
      incoming_phone_numbers: [
        { phone_number: "+918000000000", label: "private" },
      ],
    });
  });
  assert.equal(result.inventory, "matched");
  const refused = await inspectVoice(env, async (url, init) => {
    assert.equal(init?.method, "GET");
    assert.equal(init?.redirect, "error");
    return String(url).endsWith("/Balance.json")
      ? Response.json({ secret: "never read this" })
      : new Response(null, { status: 403 });
  });
  assert.equal(refused.inventory, "denied");
  assert.equal(refused.inventoryStatus, 403);
  assert.equal(refused.accountStatus, 200);
  const unavailable = await inspectVoice(
    env,
    async (url) =>
      new Response(null, {
        status: String(url).endsWith("/Balance.json") ? 200 : 404,
      }),
  );
  assert.equal(unavailable.inventory, "unavailable");
  assert.equal(unavailable.inventoryStatus, 404);
  assert.equal(unavailable.accountStatus, 200);
  assert.doesNotMatch(JSON.stringify(refused), /never read/);
  assert.doesNotMatch(
    JSON.stringify(result),
    /private|8000000000|secret|token|Basic/i,
  );
  const cases = [
    [Response.json({ incoming_phone_numbers: [] }), "empty"],
    [
      Response.json({
        incoming_phone_numbers: [{ phone_number: "+918123456789" }],
      }),
      "mismatch",
    ],
    [
      Response.json({
        incoming_phone_numbers: [{ phone_number: "+918123456789" }],
        next_page_uri: "do not follow",
      }),
      "unavailable",
    ],
    [Response.json({}), "unavailable"],
    [new Response(null, { status: 403 }), "denied"],
    [new Response(null, { status: 500 }), "unavailable"],
  ] as const;
  for (const [response, expected] of cases)
    assert.equal(
      (await inspectVoice(env, async () => response)).inventory,
      expected,
    );
  assert.equal(
    (
      await inspectVoice(
        () => undefined,
        async () => assert.fail(),
      )
    ).inventory,
    "unconfigured",
  );
});

test("No unauthenticated, cross-origin, unconfigured or preview calling", async () => {
  for (const key of Object.keys(config))
    assert.equal(
      voiceConfig((k) => (key === k ? undefined : config[k]), true),
      null,
    );
  assert.equal(
    voiceConfig((k) => config[k], false),
    null,
  );
  const hash = webhookDigest((k) => config[k])!;
  const digestOnly = (k: string) =>
    k === "SETU_WEBHOOK_SHA256" ? hash : undefined;
  assert.throws(() => authenticate("Bearer wrong", hash), /unauthorized/);
  assert.throws(() => authenticate("Bearer " + hash, hash), /unauthorized/);
  assert.throws(
    () => authenticate("Bearer " + config.SETU_WEBHOOK_SECRET, null),
    /unauthorized/,
  );
  authenticate(
    "Bearer " + config.SETU_WEBHOOK_SECRET,
    webhookDigest(digestOnly),
  );
  assert.equal(
    webhookDigest((k) => (k === "SETU_WEBHOOK_SHA256" ? "bad" : config[k])),
    null,
  );
  const req = (origin: string) =>
    new Request("https://setu.example/api/enquiries", {
      method: "POST",
      headers: { origin },
    });
  assert.equal(
    (await handler(req("https://elsewhere.example"), {} as Context)).status,
    403,
  );
  assert.equal(
    (await handler(req("https://setu.example"), {} as Context)).status,
    401,
  );
  assert.deepEqual(
    answers(
      {
        bed: "maybe",
        scheme: "yes",
        cashless: "yes",
        deposit: "10k",
        emergency: { status: "FAILED", value: "yes" },
      },
      { ...preferences, coverage: "" },
    ),
    {},
  );
});
test("Real migration, isolation, reservations and webhook lifecycle with a fake transport", async (t) => {
  const local = new NetlifyDB({ logger: () => {} });
  const connectionString = await local.start();
  const { sql, pool } = getDatabase({ connectionString });
  t.after(async () => {
    await pool.end();
    await local.stop();
  });
  await local.applyMigrations("./netlify/database/migrations");
  assert.equal(await checkSchema(sql), true);
  const owner = { id: randomUUID(), admin: false };
  const other = { id: randomUUID(), admin: true };
  const { signing_key, can_call } = await profile(sql, owner.id);
  assert.equal(can_call, false);
  const expandable = await save(
    sql,
    owner.id,
    issue(discovery, signing_key, 2),
    preferences,
  );
  const cached = (await history(sql, owner.id, expandable))[0];
  assert.equal(cached.items.length, 2);
  assert.equal(cached.candidates?.length, 3);
  assert.equal("_candidates" in cached.preferences, false);
  await assert.rejects(
    addHospital(sql, other.id, expandable, "2"),
    /forbidden/,
  );
  await assert.rejects(
    addHospital(sql, owner.id, expandable, "forged-place"),
    /shortlist/,
  );
  const added = await addHospital(sql, owner.id, expandable, "2");
  assert.equal(await addHospital(sql, owner.id, expandable, "2"), added);
  assert.equal((await history(sql, owner.id, expandable))[0].items.length, 3);
  await sql`update search_requests set preferences=jsonb_set(preferences,'{_candidateExpires}','0'::jsonb) where id=${expandable}`;
  await assert.rejects(addHospital(sql, owner.id, expandable, "3"), /expired/);
  const receipt = issue(discovery, signing_key);
  assert.doesNotMatch(receipt.payload, /omit patient|never dial|private/);
  assert.doesNotMatch(
    issue({ ...discovery, source: "google" }, signing_key).payload,
    /Lakeview/,
  );
  await assert.rejects(save(sql, other.id, receipt, preferences), /shortlist/);
  await assert.rejects(
    save(
      sql,
      owner.id,
      { ...receipt, payload: receipt.payload + " " },
      preferences,
    ),
    /shortlist/,
  );
  await assert.rejects(
    save(sql, owner.id, receipt, {
      ...preferences,
      coverage: "Policy 123456789",
    }),
    /preferences/,
  );
  const search = await save(sql, owner.id, receipt, {
    ...preferences,
    patientName: "Fixture Patient",
    patientAge: 42,
  });
  const persisted = (await history(sql, owner.id, search))[0].preferences;
  assert.equal(persisted.patientName, "Fixture Patient");
  assert.equal(persisted.patientAge, 42);
  await assert.rejects(
    save(sql, owner.id, receipt, { ...preferences, patientAge: -1 }),
    /preferences/,
  );
  assert.equal(await save(sql, owner.id, receipt, preferences), search);
  assert.deepEqual(await history(sql, other.id, search), []);
  const read = async () => (await history(sql, owner.id, search))[0].items;
  const shortlist = await read();
  assert.equal(shortlist.length, 5);
  const [a, b, c, d, e] = shortlist.map((h) => h.id);
  await assert.rejects(grant(sql, owner, other.id, true), /forbidden/);
  await assert.rejects(reserve(sql, other, a, 10), /forbidden/);
  await assert.rejects(reserve(sql, owner, a, 10), /forbidden/);
  await grant(sql, other, owner.id, true);
  const google = await save(
    sql,
    owner.id,
    issue({ ...discovery, source: "google" }, signing_key),
    preferences,
  );
  const googleItem = (await history(sql, owner.id, google))[0].items[0].id;
  for (const name of [undefined, "Unsafe {branch}"]) {
    await assert.rejects(
      dispatch(
        sql,
        owner,
        googleItem,
        voice,
        async () => assert.fail("must not dial"),
        async () => name,
      ),
      /case/,
    );
  }
  assert.equal(
    (await history(sql, owner.id, google))[0].items[0].state,
    "unsent",
  );
  await assert.rejects(
    dispatch(
      sql,
      other,
      googleItem,
      voice,
      async () => assert.fail(),
      async () => assert.fail(),
    ),
    /forbidden/,
  );
  await assert.rejects(dispatch(sql, owner, a, null), /disabled/);
  const sid = randomUUID(),
    session = randomUUID();
  let requests = 0;
  const send: typeof fetch = async (url, opts) => {
    requests++;
    assert.equal(
      url,
      "https://api.in.exotel.com/v1/Accounts/demo/Calls/connect.json",
    );
    const body = opts?.body as URLSearchParams;
    assert.equal(body.get("From"), config.SETU_DEMO_RECIPIENT);
    assert.equal(body.has("To"), false);
    assert.equal(body.get("TimeLimit"), "180");
    return Response.json({ Call: { Sid: sid } });
  };
  const race = await Promise.allSettled([
    dispatch(sql, owner, a, voice, send),
    dispatch(sql, owner, a, voice, send),
  ]);
  assert.equal(requests, 1);
  assert.equal(race.filter((x) => x.status === "fulfilled").length, 1);
  await assert.rejects(reserve(sql, owner, b, 10), /active/);
  const start = {
    bot_id: "test",
    metadata: { call_sid: sid },
    session_id: session,
    session_state: "session_start",
  };
  const run = (input: Record<string, unknown>) =>
    event(sql, voice, input, async () => undefined);
  assert.deepEqual(await run({ ...start, bot_id: "other" }), end);
  assert.deepEqual(
    await run({ ...start, metadata: { call_sid: randomUUID() } }),
    end,
  );
  assert.match(JSON.stringify(await run(start)), /Lakeview 0/);
  assert.deepEqual(await run({ ...start, session_id: randomUUID() }), end);
  const stop = {
    ...start,
    session_state: "session_end",
    structured_outputs: {
      emergency: "yes",
      bed: "maybe",
      scheme: "yes",
      deposit: 10000,
      patient_name: "omit",
    },
  };
  await run({ ...stop, session_id: randomUUID() });
  assert.equal((await read())[0].state, "connected");
  await run({ ...stop, structured_outputs: null });
  assert.equal((await read())[0].answers, null);
  await run(stop);
  await run({ ...stop, structured_outputs: { bed: "yes" } });
  assert.deepEqual((await read())[0].answers, {
    emergency: "yes",
    scheme: "yes",
    deposit: 10000,
  });
  assert.deepEqual(await run(start), end);
  await assert.rejects(reserve(sql, owner, a, 10), /duplicate/);
  await assert.rejects(reserve(sql, owner, b, 1), /limit/);
  await grant(sql, other, owner.id, false);
  await assert.rejects(reserve(sql, owner, b, 10), /forbidden/);
  await grant(sql, other, owner.id, true);
  await assert.rejects(
    dispatch(
      sql,
      owner,
      b,
      voice,
      async () => new Response(null, { status: 403 }),
    ),
    /failed/,
  );
  const nextSid = randomUUID();
  await dispatch(sql, owner, c, voice, async () =>
    Response.json({ Call: { Sid: nextSid } }),
  );
  await sql`update call_usage set started_at=now()-interval '1 minute' where enquiry_id=${c}`;
  await reconcile(sql, owner, search, voice, async () =>
    Response.json({
      Call: { Sid: nextSid, AccountSid: "demo", Status: "busy" },
    }),
  );
  assert.equal((await read())[2].state, "busy");
  await assert.rejects(
    dispatch(sql, owner, d, voice, async () => {
      throw Error("timeout");
    }),
    /uncertain/,
  );
  await assert.rejects(reserve(sql, owner, e, 10), /active/);
  assert.equal((await read())[3].state, "uncertain");
});
