import { createHash } from "node:crypto";
import { sessionStart } from "../voice/exotel.mts";
import { type Answers, fields, type Preferences } from "../enquiries.ts";
import { type SQL, matches, Rejected } from "./store.mts";
import { type Voice, validSid } from "./provider.mts";

export const end = {
  http_code: 200,
  response: { data: { call_action: { type: "end" } } },
};
const ack = { http_code: 200, response: { data: {} } };
type Payload = Record<string, unknown>;
const record = (value: unknown): Payload =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Payload)
    : {};

export function authenticate(auth: string | null, digest: string | null) {
  if (
    !digest ||
    !auth?.startsWith("Bearer ") ||
    auth.length < 39 ||
    !matches(createHash("sha256").update(auth.slice(7)).digest("hex"), digest)
  )
    throw new Rejected("unauthorized", 401);
}
export function answers(
  raw: unknown,
  preferences: Preferences,
  hospitalType?: string,
) {
  const data = record(raw);
  const result: Answers = {};
  for (const k of Object.keys(fields) as (keyof Answers)[]) {
    let value = data[k];
    if (typeof value === "object") {
      const entry = record(value);
      if (
        !["completed", "success"].includes(String(entry.status).toLowerCase())
      )
        continue;
      value = entry.value;
    }
    if (k === "deposit" || k === "estimated_cost") {
      if (
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0 &&
        value <= 10000000
      )
        result[k] = value;
    } else if (value === "yes" || value === "no") result[k] = value;
  }
  if (
    !preferences.coverage ||
    ["Private insurance", "No health insurance", "Not sure"].includes(
      preferences.coverage,
    )
  )
    delete result.scheme;
  if (result.scheme !== "yes") delete result.cashless;
  if (result.cashless !== "yes") {
    delete result.approval;
    delete result.cashless_deposit;
  }
  if (result.deposit === undefined) delete result.cashless_deposit;
  if (hospitalType === "Government") {
    delete result.deposit;
    delete result.estimated_cost;
    delete result.cashless_deposit;
  }
  if (!preferences.support?.includes("Ventilator support"))
    delete result.ventilator;
  if (!preferences.support?.includes("Oxygen support")) delete result.oxygen;
  if (!preferences.support?.includes("Blood availability")) delete result.blood;
  if (
    !preferences.specialty &&
    (!preferences.context ||
      ["Not sure", "Other emergency"].includes(preferences.context))
  )
    delete result.capability;
  return result;
}

// Only a previously bound provider SID can receive a case. Never match by phone.
export async function event(
  sql: SQL,
  voice: Pick<Voice, "bot">,
  body: Payload,
  resolveName: (id: string) => Promise<string | undefined>,
) {
  const { session_state: state, session_id: session, bot_id: bot } = body;
  const sid = record(body.metadata).call_sid ?? body.external_id;
  const start = state === "session_start";
  if (bot !== voice.bot || !validSid(sid) || !validSid(session))
    return start ? end : ack;
  if (!start && state !== "session_end") return ack;
  const [row] = await sql<{
    id: string;
    preferences: Preferences;
    hospital_type: string | null;
    directory_name: string | null;
    facility_id: string;
    session_id: string | null;
  }>`
 select h.hospital_type,h.id,r.preferences,h.directory_name,h.facility_id,c.session_id from call_usage c
 join hospital_enquiries h on h.id=c.enquiry_id join search_requests r on r.id=h.request_id
 where c.call_sid=${sid} and c.started_at>now()-interval '24 hours'`;
  if (!row) return start ? end : ack;
  if (start) {
    const accepted =
      await sql`update call_usage set session_id=${session},state='connected',updated_at=now()
   where call_sid=${sid} and started_at>now()-interval '2 minutes' and
   (state='submitted' or (state='connected' and session_id=${session})) returning enquiry_id`;
    if (!accepted.length) return end;
    const name = row.directory_name ?? (await resolveName(row.facility_id));
    const result =
      name &&
      sessionStart(sid, {
        callSid: sid,
        facility: { name },
        request: {
          ...row.preferences,
          hospitalType: row.hospital_type || undefined,
        },
        language: row.preferences.language,
      });
    if (result) return result;
    await sql`update call_usage set state='failed',updated_at=now() where call_sid=${sid} and state='connected'`;
    return end;
  }
  if (session !== row.session_id) return ack;
  const extracted = answers(
    body.structured_outputs,
    row.preferences,
    row.hospital_type || undefined,
  );
  // Empty or unrecognised insights provide no evidence. Late insights may follow end.
  await sql`with finished as (
   update call_usage set state='ended',updated_at=case when state='ended' then updated_at else now() end
   where call_sid=${sid} and session_id=${session} and state in ('connected','ended') returning enquiry_id
 )
 insert into enquiry_results(enquiry_id,answers)
 select enquiry_id,${JSON.stringify(extracted)}::jsonb from finished where ${Object.keys(extracted).length}>0
 on conflict (enquiry_id) do nothing`;
  return ack;
}
