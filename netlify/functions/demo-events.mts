import { defaults, demoSnapshot } from "../../lib/demo.ts";

// Stateless, fictional demo only. No user details, provider access or API keys.
export default function demoEvents(request: Request) {
  const params = new URL(request.url).searchParams;
  const now = Date.now();
  const scenario = params.get("scenario");
  const started = params.has("start") ? Number(params.get("start")) : now;
  const stopped = params.has("stop") ? Number(params.get("stop")) : undefined;
  if (
    request.method !== "GET" ||
    !["1", "2"].includes(scenario ?? "") ||
    !Number.isSafeInteger(started) ||
    started <= 0 ||
    started > now ||
    (stopped !== undefined &&
      (!Number.isSafeInteger(stopped) || stopped < started || stopped > now))
  ) {
    return new Response("Invalid demo request", { status: 400 });
  }
  const snapshot = demoSnapshot(
    {
      request: { ...defaults, location: scenario === "2" ? "Kolkata" : "" },
      started,
      stopped,
      selected: [],
    },
    now,
  );
  return Response.json(
    { source: "demo", start: started, at: stopped ?? now, snapshot },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
