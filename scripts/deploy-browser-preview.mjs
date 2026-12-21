import { randomBytes, createHash, createHmac } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// These are deployment settings, not credentials. Keep them on every update to
// this alias; manual deploy overrides are not inherited by the next deploy.
const origin = "https://browser-voice--setu-care-demo.netlify.app";
const webhookSecret = process.env.ELEVENLABS_WEBHOOK_SECRET?.trim();
if (!webhookSecret) {
  console.error(
    "Load the existing preview signing secret into ELEVENLABS_WEBHOOK_SECRET before deploying. No deploy was started.",
  );
  process.exit(1);
}
const token = randomBytes(32).toString("hex");
const check =
  Date.now() + "." + createHash("sha256").update(token).digest("hex");
const args = [
  "deploy",
  "--build",
  "--context",
  "deploy-preview",
  "--alias",
  "browser-voice",
  "--skip-functions-cache",
  "--dir",
  "out",
  "--functions",
  "netlify/functions",
  "--message",
  "SETU browser voice preview",
  "--env",
  "NETLIFY_NEXT_PLUGIN_SKIP=true",
  "--env",
  "SETU_BROWSER_VOICE_ENABLED=true",
  "--env",
  "SETU_BROWSER_VOICE_ALLOWED_ORIGINS=" + origin,
  "--env",
  "SETU_BROWSER_VOICE_DAILY_LIMIT=0",
  "--env",
  "ELEVENLABS_AGENT_ID=agent_3801maabwddwfs5bb311p544yk6t",
  "--env",
  "SETU_LIVE_CALLS_ENABLED=false",
  "--env",
  "SETU_DEPLOY_TEST_BROWSER_TOKEN=true",
  "--secret-env",
  "SETU_DEPLOY_CHECK=" + check,
];
// Carry the signing secret on every preview update. The API key stays in Netlify.
args.push("--secret-env", "ELEVENLABS_WEBHOOK_SECRET=" + webhookSecret);
// Invoke the locally installed CLI directly when available. This avoids Windows
// shell quoting and keeps secret values out of shell command text.
const entry =
  process.env.NETLIFY_CLI_ENTRYPOINT ||
  fileURLToPath(
    new URL(
      "../.tools/netlify/node_modules/netlify-cli/bin/run.js",
      import.meta.url,
    ),
  );
const child = existsSync(entry)
  ? spawn(process.execPath, [entry, ...args], {
      stdio: "inherit",
      windowsHide: true,
    })
  : spawn("netlify", args, { stdio: "inherit" });
const code = await new Promise((resolve, reject) => {
  child.on("error", reject);
  child.on("exit", resolve);
});
if (code !== 0) process.exit(code || 1);

const response = await fetch(origin + "/api/demo-readiness", {
  method: "POST",
  headers: { Authorization: "Bearer " + token },
  signal: AbortSignal.timeout(30000),
});
const result = await response.json();
// This endpoint returns status and booleans, never credentials or patient data.
console.log(
  "Browser preview readiness",
  response.status,
  JSON.stringify(result.browser),
);
if (response.status === 404) {
  // A deployment may retain an older diagnostic authorization setting. Do not
  // mistake that for a voice failure or report full readiness without evidence.
  const stamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({
    type: "post_call_transcription",
    event_timestamp: Number(stamp),
    data: {
      agent_id: "agent_3801maabwddwfs5bb311p544yk6t",
      conversation_id:
        "setu-unbound-deploy-check-" + randomBytes(12).toString("hex"),
      status: "done",
    },
  });
  const signed = await fetch(origin + "/api/elevenlabs-events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "ElevenLabs-Signature":
        "t=" +
        stamp +
        ",v0=" +
        createHmac("sha256", webhookSecret)
          .update(stamp + "." + body)
          .digest("hex"),
    },
    body,
    signal: AbortSignal.timeout(20000),
  });
  const unsigned = await fetch(origin + "/api/elevenlabs-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(20000),
  });
  console.log(
    "Signed callback",
    signed.status,
    "Unsigned callback",
    unsigned.status,
  );
  if (signed.status !== 200 || unsigned.status !== 401) process.exitCode = 1;
  console.log(
    "Protected readiness diagnostic unavailable. Callback checks do not verify a live microphone conversation; check browser availability while signed in.",
  );
} else if (
  !response.ok ||
  result.browser?.status !== "ready" ||
  !result.browser.schema ||
  result.browser.agentStatus !== 200 ||
  !result.browser.webhookConfigured ||
  !result.browser.analysisReady ||
  !result.browser.tokenIssued
) {
  console.error(
    "Preview published, but browser voice readiness failed. Check its Functions settings before testing.",
  );
  process.exitCode = 1;
}
