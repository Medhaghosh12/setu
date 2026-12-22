import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { DatabaseConnection } from "@netlify/database";
import type { Discovery } from "../discovery/types.ts";
import type { Preferences, Receipt, Saved } from "../enquiries.ts";
import { practiceCase } from "../voice/exotel.mts";

export type SQL = DatabaseConnection["sql"];
export type Actor = { id: string; admin: boolean };
export const uuid = (s: unknown): s is string =>
  typeof s === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);
export class Rejected extends Error {
  status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.status = status;
  }
}
export function matches(a: unknown, b: string) {
  if (typeof a !== "string") return false;
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export async function profile(sql: SQL, id: string) {
  await sql`insert into profiles(id) values(${id}) on conflict do nothing`;
  const [p] = await sql<{
    signing_key: string;
    can_call: boolean;
  }>`select signing_key, can_call from profiles where id=${id}`;
  return p;
}

function sign(payload: string, key: string) {
  return createHmac("sha256", key).update(payload).digest("base64url");
}
// Sign server-discovered IDs. Directory contact metadata is public branch data;
// Google names and patient location stay out of the receipt.
export function issue(result: Discovery, key: string, limit = 5): Receipt {
  const listing = (r: Discovery["results"][number], index: number) => ({
    facility: r.id,
    position: index + 1,
    hospitalType: [
      "Government",
      "Charitable",
      "Private",
      "Nursing homes",
    ].includes(r.owner)
      ? r.owner
      : null,
    name: result.source === "directory" ? r.name : null,
    ...(limit === 2 && result.source === "directory"
      ? {
          address: r.address,
          phone:
            r.phone && /^[+\d\s()-]{6,30}$/.test(r.phone) ? r.phone : undefined,
          maps: r.maps,
        }
      : {}),
  });
  const payload = JSON.stringify({
    id: randomUUID(),
    expires: Date.now() + 1800000,
    source: result.source,
    ...(limit === 2
      ? {
          candidates: result.results
            .slice(2, 5)
            .map((r, i) => listing(r, i + 2)),
        }
      : {}),
    listings: result.results.slice(0, limit === 2 ? 2 : 5).map((r) => ({
      facility: r.id,
      hospitalType: [
        "Government",
        "Charitable",
        "Private",
        "Nursing homes",
      ].includes(r.owner)
        ? r.owner
        : null,
      name: result.source === "directory" ? r.name : null,
      ...(limit === 2 && result.source === "directory"
        ? {
            address: r.address,
            phone:
              r.phone && /^[+\d\s()-]{6,30}$/.test(r.phone)
                ? r.phone
                : undefined,
            maps: r.maps,
          }
        : {}),
    })),
  });
  return { payload, signature: sign(payload, key) };
}

export async function save(
  sql: SQL,
  owner: string,
  receipt: Receipt,
  details: Preferences,
) {
  const { signing_key } = await profile(sql, owner);
  if (
    typeof receipt?.payload !== "string" ||
    !matches(receipt.signature, sign(receipt.payload, signing_key))
  )
    throw new Rejected("shortlist", 403);
  const {
    id,
    expires,
    source,
    listings,
    candidates = [],
  } = JSON.parse(receipt.payload);
  if (
    !uuid(id) ||
    expires <= Date.now() ||
    !Array.isArray(listings) ||
    !listings.length ||
    listings.length > 5
  )
    throw new Rejected("expired", 409);
  if (!Array.isArray(candidates) || candidates.length > 3)
    throw new Rejected("shortlist", 403);
  if (
    !details ||
    Object.keys(details).some(
      (k) =>
        ![
          "bed",
          "context",
          "coverage",
          "language",
          "specialty",
          "emergencies",
          "emergencyDetail",
          "support",
          "bloodGroup",
          "hospitalTypes",
          "budget",
          "patientName",
          "patientAge",
          "coverageCategory",
        ].includes(k),
    ) ||
    !practiceCase({
      facility: { name: "Check" },
      request: details,
      language: details.language,
    })
  )
    throw new Rejected("preferences");
  const stored = {
    ...details,
    _candidates: candidates,
    _candidateExpires: expires,
    ...(source === "directory"
      ? {
          _directory: Object.fromEntries(
            [...listings, ...candidates].map((row) => [
              row.facility,
              {
                name: row.name,
                address: row.address,
                phone: row.phone,
                maps: row.maps,
              },
            ]),
          ),
        }
      : {}),
  };
  // Atomic save. Replaying the same search never creates another set of call slots.
  await sql`with saved as (
    insert into search_requests (id,owner_id,source,preferences)
    values(${id},${owner},${source},${JSON.stringify(stored)}::jsonb)
    on conflict do nothing returning id
  )
  insert into hospital_enquiries(request_id,position,facility_id,directory_name,hospital_type)
  select saved.id,ordinality,entry->>'facility',entry->>'name',entry->>'hospitalType'
  from saved,jsonb_array_elements(${JSON.stringify(listings)}::jsonb) with ordinality as l(entry,ordinality)`;
  return id;
}
export async function addHospital(
  sql: SQL,
  owner: string,
  requestId: string,
  facility: string,
) {
  const [request] = await sql<{
    preferences: {
      _candidates?: NonNullable<Saved["candidates"]>;
      _candidateExpires?: number;
    };
  }>`select preferences from search_requests where id=${requestId} and owner_id=${owner}`;
  if (!request) throw new Rejected("forbidden", 403);
  const pool = request.preferences._candidates;
  if (
    !Array.isArray(pool) ||
    !Number.isFinite(Number(request.preferences._candidateExpires)) ||
    Number(request.preferences._candidateExpires) <= Date.now()
  )
    throw new Rejected("expired", 409);
  const candidate = pool.find((row) => row.facility === facility);
  if (
    !candidate ||
    !Number.isInteger(candidate.position) ||
    candidate.position < 3 ||
    candidate.position > 5
  )
    throw new Rejected("shortlist", 403);
  await sql`insert into hospital_enquiries(request_id,position,facility_id,directory_name,hospital_type)
    values(${requestId},${candidate.position},${facility},${candidate.name},${candidate.hospitalType}) on conflict do nothing`;
  const [row] = await sql<{
    id: string;
  }>`select id from hospital_enquiries where request_id=${requestId} and facility_id=${facility}`;
  return row.id;
}
export async function history(
  sql: SQL,
  owner: string,
  focus: string | null,
  page = 0,
  starred = false,
) {
  return await sql<Saved>`with recent as (
      select * from search_requests where owner_id=${owner} and (${focus}::uuid is null or id=${focus}::uuid)
      and (not ${starred} or exists(select 1 from hospital_enquiries fav where fav.request_id=search_requests.id and fav.favourite))
      order by created_at desc,id desc limit 16 offset ${page * 15}
    )
    select r.id,r.created_at as created,r.preferences - '_candidates' - '_candidateExpires' - '_directory' as preferences,r.source,
      r.preferences->'_candidates' as candidates,r.preferences->'_candidateExpires' as "candidateExpires",
      jsonb_agg(jsonb_build_object(
        'id',h.id,'facilityId',h.facility_id,'position',h.position,'name',h.directory_name,'favourite',h.favourite,'hospitalType',h.hospital_type,
        'state',case when c.state in ('reserved','submitted','connected') and c.started_at<now()-interval '10 minutes'
                    then 'uncertain' else coalesce(c.state,'unsent') end,
        'updated',c.updated_at,
        'answers',case when c.state='ended' and c.session_id is not null then a.answers end
      ) order by h.position) as items
    from recent r join hospital_enquiries h on h.request_id=r.id
    left join call_usage c on c.enquiry_id=h.id
    left join enquiry_results a on a.enquiry_id=h.id
    group by r.id,r.created_at,r.preferences,r.source order by r.created_at desc,r.id desc`;
}
export async function reserve(
  sql: SQL,
  actor: Actor,
  id: string,
  limit: number,
) {
  const [row] = await sql<{
    status: string;
  }>`select reserve_demo_call(${actor.id},${actor.admin},${id},${limit}) as status`;
  if (row.status !== "reserved")
    throw new Rejected(
      row.status,
      row.status === "forbidden" ? 403 : row.status === "duplicate" ? 409 : 429,
    );
}
export async function grant(
  sql: SQL,
  actor: Actor,
  id: string,
  allowed: boolean,
) {
  if (!actor.admin || actor.id === id) throw new Rejected("forbidden", 403);
  const rows =
    await sql`update profiles set can_call=${allowed} where id=${id} returning id`;
  if (!rows.length) throw new Rejected("member", 404);
}
