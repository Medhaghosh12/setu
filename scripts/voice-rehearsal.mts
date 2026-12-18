// Generate an evidence-based, offline walkthrough. No provider credentials,
// live network adapter, production database or caller-supplied case is used.
import assert from "node:assert/strict";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { NetlifyDB } from "@netlify/database-dev";
import { getDatabase } from "@netlify/database";
import {
  profile,
  issue,
  save,
  history,
  grant,
} from "../lib/coordination/store.mts";
import {
  dispatch,
  voiceConfig,
  reconcile,
  webhookDigest,
} from "../lib/coordination/provider.mts";
import { event, end, authenticate } from "../lib/coordination/events.mts";
import { sessionStart } from "../lib/voice/exotel.mts";
import type { Preferences, Item } from "../lib/enquiries.ts";
import type { Discovery } from "../lib/discovery/types.ts";

const scenarios = [
  {
    name: "Lakeview Medical Centre",
    kind: "Cashless enquiry",
    language: "English",
    coverage: "Ayushman Bharat PM-JAY",
    state: "ended",
    output: {
      emergency: "yes",
      capability: "yes",
      bed: "yes",
      scheme: "yes",
      cashless: "yes",
      approval: "unknown",
      deposit: { status: "completed", value: 10000 },
      cashless_deposit: "unknown",
    },
    expected: {
      emergency: "yes",
      capability: "yes",
      bed: "yes",
      scheme: "yes",
      cashless: "yes",
      deposit: 10000,
    },
  },
  {
    name: "Riverbank Medical Centre",
    kind: "Full ICU",
    language: "Hindi",
    coverage: "",
    state: "ended",
    output: {
      emergency: "yes",
      capability: "unknown",
      bed: "no",
      cashless: "yes",
      scheme: "yes",
      deposit: "a range",
    },
    expected: { emergency: "yes", bed: "no" },
  },
  {
    name: "Maple Cross Clinic",
    kind: "No answer",
    language: "English",
    coverage: "",
    state: "no-answer",
    expected: null,
  },
  {
    name: "Willow Hill Hospital",
    kind: "Request rejected",
    language: "English",
    coverage: "",
    state: "failed",
    expected: null,
  },
] as const;

const database = new NetlifyDB({ logger: () => {} });
const connectionString = await database.start();
const { pool, sql } = getDatabase({ connectionString });
try {
  await database.applyMigrations("./netlify/database/migrations");
  const actor = { id: randomUUID(), admin: false };
  const { signing_key } = await profile(sql, actor.id);
  const token = randomBytes(32).toString("hex");
  const cfg: Record<string, string> = {
    EXOTEL_API_HOST: "api.exotel.com",
    EXOTEL_ACCOUNT_SID: "fictional",
    EXOTEL_API_KEY: "fixture",
    EXOTEL_API_TOKEN: "fixture",
    EXOTEL_BOT_ID: "fictional-bot",
    EXOTEL_FLOW_ID: "123",
    EXOTEL_EXOPHONE: "08000000000",
    SETU_DEMO_RECIPIENT: "+919000000000",
    SETU_WEBHOOK_SHA256: createHash("sha256").update(token).digest("hex"),
    SETU_LIVE_CALLS_ENABLED: "true",
  };
  const env = (key: string) => cfg[key];
  const voice = voiceConfig(env, true)!;
  // Even a regression that ignores the supplied transport cannot use a real URL.
  voice.api = "https://transport.invalid/";
  const trace = [];
  let attempts = 0;
  for (const [index, s] of scenarios.entries()) {
    const input: Preferences = {
      context: "Chest pain",
      specialty: "Cardiology",
      bed: "ICU bed",
      coverage: s.coverage,
      language: s.language,
    };
    const discovery: Discovery = {
      source: "directory",
      location: "Fictional",
      plan: s.coverage,
      found: 1,
      results: [
        {
          id: "sample-" + index,
          name: s.name,
          address: "",
          pin: "",
          area: "",
          owner: "",
          scope: "pin",
        },
      ],
    };
    const request = await save(
      sql,
      actor.id,
      issue(discovery, signing_key),
      input,
    );
    const read = async () =>
      (await history(sql, actor.id, request))[0].items[0];
    const stored = await read();
    const steps: Item["state"][] = [stored.state];
    const sid = randomUUID(),
      session = randomUUID();
    const transport: typeof fetch = async (url, opts) => {
      assert.equal(String(url), "https://transport.invalid/connect.json");
      const body = opts?.body as URLSearchParams;
      assert.equal(body.get("From"), cfg.SETU_DEMO_RECIPIENT);
      assert.equal(body.has("To"), false);
      attempts++;
      return s.state === "failed"
        ? new Response(null, { status: 403 })
        : Response.json({ Call: { Sid: sid } });
    };
    if (index === 0) {
      await assert.rejects(
        dispatch(sql, actor, stored.id, voice, transport),
        /forbidden/,
      );
      assert.equal(attempts, 0);
      await grant(sql, { id: randomUUID(), admin: true }, actor.id, true);
    }
    const submit = () => dispatch(sql, actor, stored.id, voice, transport);
    if (s.state === "failed") await assert.rejects(submit(), /failed/);
    else await submit();
    steps.push((await read()).state);
    let greeting = "";
    if (s.state === "ended") {
      const payload = {
        bot_id: voice.bot,
        session_id: session,
        metadata: { call_sid: sid },
      };
      const callback = (data: Record<string, unknown>) => {
        authenticate("Bearer " + token, webhookDigest(env));
        return event(
          sql,
          voice,
          { ...payload, ...data },
          async () => undefined,
        );
      };
      assert.deepEqual(
        await callback({
          session_state: "session_start",
          metadata: { call_sid: randomUUID() },
        }),
        end,
      );
      const opened = await callback({ session_state: "session_start" });
      const planned = sessionStart(sid, {
        callSid: sid,
        facility: { name: s.name },
        language: s.language,
        request: input,
      });
      assert.ok(planned);
      assert.deepEqual(opened, planned);
      const data = planned.response.data;
      greeting = data.greeting_message.text;
      assert.equal(data.session_constants.hospital_name, s.name);
      assert.equal(data.session_constants.insurance_plan, s.coverage || "NONE");
      steps.push((await read()).state);
      await callback({ session_state: "session_end" });
      const finished = await read();
      steps.push(finished.state);
      assert.equal(finished.answers, null);
      await callback({
        session_state: "session_end",
        structured_outputs: s.output,
      });
      await callback({
        session_state: "session_end",
        structured_outputs: { bed: "yes", deposit: 1 },
      });
    } else if (s.state === "no-answer") {
      await sql`update call_usage set started_at=now()-interval '1 minute' where enquiry_id=${stored.id}`;
      await reconcile(sql, actor, request, voice, async (url) => {
        assert.equal(String(url), voice.api + sid + ".json");
        return Response.json({
          Call: { Sid: sid, AccountSid: voice.sid, Status: "no-answer" },
        });
      });
      steps.push((await read()).state);
    }
    const final = await read();
    assert.equal(final.state, s.state);
    assert.deepEqual(final.answers, s.expected);
    await assert.rejects(submit(), /duplicate/);
    assert.equal(attempts, index + 1);
    trace.push({
      title: s.kind,
      branch: s.name,
      input,
      steps,
      greeting,
      answers: final.answers,
    });
    console.log(
      s.kind,
      steps.join(" → "),
      Object.keys(final.answers ?? {}).length,
      "answers",
    );
  }
  const output = new URL("../lib/voice/rehearsal.json", import.meta.url);
  if (process.argv.includes("--write"))
    await writeFile(output, JSON.stringify(trace, null, 2) + "\n");
  else
    assert.deepEqual(
      JSON.parse(await readFile(output, "utf8")),
      trace,
      "Review changes before regenerating the rehearsal.",
    );
  console.log("Rehearsal passed. Four fictional requests, zero phone calls.");
} finally {
  await pool.end();
  await database.stop();
}
