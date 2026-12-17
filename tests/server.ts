import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { once } from "node:events";
import { localApi } from "../scripts/local-api.mts";
import sirv from "sirv";

export default async function setup() {
  if (!existsSync("out/index.html"))
    throw new Error("Run npm run build before testing the static export.");
  delete process.env.GOOGLE_MAPS_API_KEY;
  const serve = sirv("out");
  const server = createServer(async (req, res) => {
    if (!(await localApi(req, res))) return serve(req, res);
  });
  server.listen(4174, "127.0.0.1");
  await once(server, "listening");
  return async () => {
    server.close();
    server.closeAllConnections();
  };
}
