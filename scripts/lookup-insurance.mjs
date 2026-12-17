import { parseArgs } from "node:util";
import {
  lookupInsurance,
  insurancePlans,
} from "../lib/discovery/insurance.mts";
const { values } = parseArgs({
  options: Object.fromEntries(
    ["plan", "state", "area", "pin", "name", "sourceId", "matchKey"].map(
      (field) => [field, { type: "string" }],
    ),
  ),
});
if (!values.plan) console.log("Available plans", insurancePlans);
else {
  const { candidates, ...result } = await lookupInsurance(values);
  console.log({ ...result, count: candidates.length });
  console.table(
    candidates
      .slice(0, 15)
      .map((r) => ({
        name: r.name,
        state: r.state,
        area: r.area,
        pin: r.pin,
        sourceId: r.source_id,
        key: r.match_key,
      })),
  );
  if (result.status === "unavailable") process.exitCode = 1;
}
