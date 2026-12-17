import { createServer } from "node:http";
import sirv from "sirv";
import { localApi } from "./local-api.mts";
import { existsSync } from "node:fs";

const dev = process.argv.includes("--dev");
const port =
  Number(process.argv[process.argv.indexOf("--port") + 1]) ||
  Number(process.env.PORT) ||
  (dev ? 3000 : 4173);
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const next = dev
  ? (await import("next")).default({ dev, hostname: "127.0.0.1", port })
  : null;
await next?.prepare();
const serve = next ? next.getRequestHandler() : sirv("out");
createServer(async (req, res) => {
  if (!(await localApi(req, res))) return serve(req, res);
}).listen(port, "127.0.0.1", () =>
  console.log("SETU at http://127.0.0.1:" + port),
);
