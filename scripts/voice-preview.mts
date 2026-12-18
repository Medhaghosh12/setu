// Local rendering for Exotel Test Agent > Chat only. No API or credentials.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { sessionStart, type DemoEnquiry } from "../lib/voice/exotel.mts";

const example: DemoEnquiry = {
  callSid: "fictional-chat-preview",
  facility: { name: "Lakeview Medical Centre" },
  language: "English",
  request: {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU bed",
    coverage: "Ayushman Bharat PM-JAY",
  },
};
const start = sessionStart(example.callSid, example);
if (!start) throw new Error("Invalid preview case");
// This chat tester is already briefed. Leave the phone demo's consent greeting intact.
const firstMessage = `Hello, this is SETU’s AI care assistant. I’m calling to enquire about an emergency admission. Am I speaking with the admissions desk at ${example.facility.name}?`;
start.response.data.greeting_message.text = firstMessage;
const { session_constants } = start.response.data;
const dir = new URL("../.tools/voice-preview/", import.meta.url);
let prompt = await readFile(
  new URL("../lib/voice/system-prompt.txt", import.meta.url),
  "utf8",
);
for (const [key, value] of Object.entries(session_constants)) {
  const token = "{" + key + "}";
  if (!prompt.includes(token)) throw new Error("Unused field " + key);
  prompt = prompt.replaceAll(token, () => value);
}
if (/[{}]/.test(prompt)) throw new Error("Unresolved preview field");
await mkdir(dir, { recursive: true });
await Promise.all([
  writeFile(new URL("system-prompt.txt", dir), prompt),
  writeFile(new URL("first-message.txt", dir), firstMessage + "\n"),
  writeFile(
    new URL("session-start.json", dir),
    JSON.stringify(start, null, 2) + "\n",
  ),
]);
console.log("Created the fictional chat preview in .tools/voice-preview/");
