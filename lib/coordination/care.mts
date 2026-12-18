import {
  emptyCare,
  validSettings,
  type CareSettings,
  type CareRecord,
} from "../care.ts";
import { Rejected, type SQL, profile } from "./store.mts";

export async function getCare(sql: SQL, owner: string): Promise<CareRecord> {
  await profile(sql, owner);
  const [row] = await sql<{ settings: CareSettings | null; revision: number }>`
  select care_settings as settings,settings_revision as revision from profiles where id=${owner}`;
  return { owner, revision: row.revision, settings: row.settings ?? emptyCare };
}
export async function setCare(
  sql: SQL,
  owner: string,
  revision: unknown,
  settings: unknown,
): Promise<CareRecord> {
  if (
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    revision >= 2147483647 ||
    !validSettings(settings)
  )
    throw new Rejected("care");
  const [row] = await sql<{
    revision: number;
  }>`update profiles set care_settings=${JSON.stringify(settings)}::jsonb,
   settings_revision=settings_revision+1 where id=${owner} and settings_revision=${revision}
   returning settings_revision as revision`;
  if (!row) throw new Rejected("conflict", 409);
  return { owner, revision: row.revision, settings };
}
export async function favourite(
  sql: SQL,
  owner: string,
  id: string,
  selected: boolean,
) {
  const result = await sql`update hospital_enquiries h set favourite=${selected}
    from search_requests r where h.id=${id} and h.request_id=r.id and r.owner_id=${owner} returning h.id`;
  if (!result.length) throw new Rejected("forbidden", 403);
}
