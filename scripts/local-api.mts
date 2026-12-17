import type { IncomingMessage, ServerResponse } from "node:http";
import discovery from "../netlify/functions/discovery.mts";
import demoEvents from "../netlify/functions/demo-events.mts";

export async function localApi(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url!, "http://127.0.0.1");
  if (
    !["/api/discovery", "/.netlify/functions/demo-events"].includes(
      url.pathname,
    )
  )
    return false;
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req) {
    if ((length += chunk.length) > 2048) {
      res.writeHead(413);
      res.end();
      return true;
    }
    chunks.push(chunk);
  }
  const request = new Request(url, {
    method: req.method,
    headers: {
      "content-type": req.headers["content-type"] || "",
      "sec-fetch-site": String(req.headers["sec-fetch-site"] || ""),
    },
    body: length && req.method === "POST" ? Buffer.concat(chunks) : undefined,
  });
  const result =
    url.pathname === "/api/discovery"
      ? await discovery(request)
      : demoEvents(request);
  res.writeHead(result.status, Object.fromEntries(result.headers));
  res.end(await result.text());
  return true;
}
