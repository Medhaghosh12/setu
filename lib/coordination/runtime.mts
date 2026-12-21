import { getUser } from "@netlify/identity";
import { getDatabase, type DatabaseConnection } from "@netlify/database";
import type { Context } from "@netlify/functions";
import { Rejected, uuid } from "./store.mts";
import { voiceConfig } from "./provider.mts";

let db: DatabaseConnection | undefined;
export function database() {
  return (db ??= getDatabase()).sql;
}
export async function currentActor() {
  const user = await getUser();
  if (!user || !uuid(user.id)) throw new Rejected("signin", 401);
  return { id: user.id, admin: user.roles?.includes("setu-admin") === true };
}
export const env = (name: string) =>
  (process.env[name] ??
    (typeof Netlify !== "undefined" ? Netlify.env.get(name) : undefined))?.trim();
export function live(req: Request, ctx: Context) {
  return voiceConfig(
    env,
    ctx.deploy.published &&
      ctx.deploy.context === "production" &&
      !!ctx.site.url &&
      new URL(req.url).origin === new URL(ctx.site.url).origin,
  );
}
export function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function parse(req: Request, max = 8192) {
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    throw new Rejected("invalid", 415);
  if (Number(req.headers.get("content-length")) > max)
    throw new Rejected("size", 413);
  const body = await req.text();
  if (body.length > max) throw new Rejected("size", 413);
  try {
    const value = JSON.parse(body);
    if (value && typeof value === "object" && !Array.isArray(value))
      return value;
  } catch {}
  throw new Rejected("invalid");
}
export function failure(e: unknown) {
  return e instanceof Rejected
    ? reply({ error: e.message }, e.status)
    : reply({ error: "unavailable" }, 503);
}
