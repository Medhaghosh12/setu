import { createHash } from "node:crypto";
import type { VoiceCheck } from "../enquiries.ts";
import { voiceSettings, type Env } from "./provider.mts";
import { matches, type SQL } from "./store.mts";

// This is a read-only inventory check. No flow, destination or number is
// supplied by the client. A rental alone does not prove outbound entitlement.
export async function inspectVoice(
  env: Env,
  send = fetch,
): Promise<VoiceCheck> {
  const { account, caller, bot, flow, phone, webhook, limit } =
    voiceSettings(env);
  const summary: VoiceCheck = {
    region:
      account?.host === "api.exotel.com"
        ? "Singapore"
        : account
          ? "Mumbai"
          : undefined,
    inventory: "unconfigured",
    caller: !!caller,
    agent: !!bot,
    flow: !!flow,
    recipient: !!phone,
    webhook,
    limit: !!limit,
  };
  if (!account) return summary;
  const number = (s: string) => s.replace(/^(?:\+91|91(?=\d{10}$)|0)/, "");
  summary.inventory = "unavailable";
  const request = {
    method: "GET",
    headers: {
      Authorization: account.authorization,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(6500),
    redirect: "error" as const,
  };
  try {
    const response = await send(
      "https://" +
        account.host +
        "/v2_beta/Accounts/" +
        account.sid +
        "/IncomingPhoneNumbers?Page=1&PageSize=100",
      request,
    );
    summary.inventoryStatus = response.status;
    if ([401, 403, 404].includes(response.status)) {
      // A 404 does not establish that there are zero rented numbers.
      if (response.status !== 404) summary.inventory = "denied";
      await response.body?.cancel();
      // Distinguish a restricted inventory API from an account-wide failure.
      // Use only the HTTP status. Don't parse, log or expose financial data.
      const status = await send(
        "https://" +
          account.host +
          "/v1/Accounts/" +
          account.sid +
          "/Balance.json",
        request,
      );
      summary.accountStatus = status.status;
      await status.body?.cancel();
      return summary;
    }
    if (!response.ok) return summary;
    const body = await response.json();
    const rows = body?.incoming_phone_numbers;
    if (!Array.isArray(rows)) return summary;
    if (!rows.length && !body.next_page_uri) summary.inventory = "empty";
    else if (
      rows.some(
        (row) => typeof row?.phone_number === "string" && row.phone_number,
      )
    ) {
      if (!caller) summary.inventory = "listed";
      else if (
        rows.some(
          (row) =>
            typeof row?.phone_number === "string" &&
            number(row.phone_number) === number(caller),
        )
      )
        summary.inventory = "matched";
      else if (!body.next_page_uri) summary.inventory = "mismatch";
    }
  } catch {
    // Never reflect an Exotel error, number or authorization header.
  }
  return summary;
}

// A deploy can opt into a read-only smoke test for up to ten minutes.
// Only a digest goes into the deploy. This grants no Identity or call access.
export function authorizedCheck(
  header: string | null,
  config?: string,
  now = Date.now(),
) {
  if (!config || !header || !/^Bearer [a-f0-9]{64}$/.test(header)) return false;
  const [start, digest, extra] = config.split(".");
  const age = now - Number(start);
  return (
    extra === undefined &&
    age >= 0 &&
    age < 600000 &&
    matches(digest, createHash("sha256").update(header.slice(7)).digest("hex"))
  );
}

export async function checkSchema(sql: SQL) {
  // Plan a read of the actual columns without querying anyone's saved data.
  await sql`select p.signing_key, p.can_call,p.care_settings,p.settings_revision, r.preferences, h.facility_id,h.favourite,
    c.call_sid, c.session_id, a.answers
    from profiles p join search_requests r on p.id=r.owner_id
    join hospital_enquiries h on h.request_id=r.id
    left join call_usage c on c.enquiry_id=h.id
    left join enquiry_results a on a.enquiry_id=h.id limit 0`;
  const [row] = await sql<{ present: boolean }>`select to_regprocedure(
    'reserve_demo_call(uuid,boolean,uuid,integer)') is not null as present`;
  return row?.present === true;
}
