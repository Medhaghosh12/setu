import test from "node:test";
import assert from "node:assert/strict";
import { transcriptLine } from "../lib/voice-transcript.ts";
import { browserCase } from "../lib/voice/elevenlabs.mts";
import { readFile } from "node:fs/promises";
import { collect } from "../lib/voice/elevenlabs.mts";
test("five-language transcript text stays native while provider-normalised answers use English enums and numeric INR", () => {
  const replies = [
    "Yes, an ICU bed is available. Ten thousand rupees.",
    "हाँ, आईसीयू बेड उपलब्ध है। दस हज़ार रुपये।",
    "হ্যাঁ, আইসিইউ বেড আছে। দশ হাজার টাকা।",
    "ಹೌದು, ಐಸಿಯು ಹಾಸಿಗೆ ಇದೆ. ಹತ್ತು ಸಾವಿರ ರೂಪಾಯಿ.",
    "ஆம், ஐசியு படுக்கை உள்ளது. பத்தாயிரம் ரூபாய்.",
  ];
  const p = {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU",
    coverage: "",
    language: "English" as const,
  };
  for (const reply of replies) {
    const lines = transcriptLine([], {
      source: "user",
      event_id: 1,
      message: reply,
    });
    assert.equal(lines[0].text, reply);
    assert.deepEqual(collect({ transcript: reply }, p).answers, {});
    const results = collect(
      {
        practice_valid: { value: "yes" },
        bed: { value: "yes" },
        deposit: { value: 10000 },
      },
      p,
    );
    assert.deepEqual(results.answers, { bed: "yes", deposit: 10000 });
  }
  assert.deepEqual(
    collect(
      {
        practice_valid: { value: "yes" },
        bed: { value: "হ্যাঁ" },
        deposit: { value: "பத்தாயிரம்" },
      },
      p,
    ).answers,
    {},
  );
});
test("all supported languages open in English and extraction descriptions require canonical English output", async () => {
  const prompt = await readFile(
    new URL("../lib/voice/elevenlabs/system-prompt.txt", import.meta.url),
    "utf8",
  );
  const fields = JSON.parse(
    await readFile(
      new URL("../lib/voice/elevenlabs/analysis.json", import.meta.url),
      "utf8",
    ),
  );
  assert.match(prompt, /first spoken turn is always English/);
  assert.match(
    prompt,
    /Kannada use kn, for Hindi hi, Bengali bn, Tamil ta and English en/,
  );
  assert.match(prompt, /Do not restart the call or repeat answered questions/);
  for (const field of Object.values(fields) as {
    description: string;
    type: string;
  }[]) {
    assert.ok(field.description.length <= 500);
    for (const language of ["English", "Hindi", "Bengali", "Kannada", "Tamil"])
      assert.ok(field.description.includes(language));
  }
});
test("hospital opening stays dynamic and the close requires disconnection without offering further help", async () => {
  const prompt = await readFile(
    new URL("../lib/voice/elevenlabs/system-prompt.txt", import.meta.url),
    "utf8",
  );
  const first = await readFile(
    new URL("../lib/voice/elevenlabs/first-message.txt", import.meta.url),
    "utf8",
  );
  assert.equal(first.trim(), "Hello, is this {{hospital_name}}?");
  assert.match(
    prompt,
    /Do not volunteer SETU, demo, simulation, practice or AI background/,
  );
  assert.match(
    prompt,
    /If directly asked who you are or whether this is real, answer truthfully/,
  );
  assert.match(prompt, /Invoke the built-in end_call tool to disconnect/);
  assert.match(prompt, /Never ask whether you can help them/);
  assert.doesNotMatch(prompt, /Manipal|Yeshwanthpur|Activ One/);
});
test("every master prompt placeholder is supplied independently for each hospital", async () => {
  const prompt = await readFile(
    new URL("../lib/voice/elevenlabs/system-prompt.txt", import.meta.url),
    "utf8",
  );
  const prefs = {
    context: "Chest pain",
    specialty: "Cardiology",
    bed: "ICU",
    coverage: "Ayushman Bharat PM-JAY",
    language: "English" as const,
    support: ["Oxygen support"],
  };
  const first = browserCase("First Hospital", prefs, "Government")!;
  const second = browserCase("Second Hospital", prefs, "Private")!;
  for (const match of prompt.matchAll(/\{\{(\w+)\}\}/g))
    assert.equal(typeof first[match[1]], "string", match[1]);
  assert.equal(first.hospital_name, "First Hospital");
  assert.equal(second.hospital_name, "Second Hospital");
  assert.equal(first.hospital_type, "Government");
  assert.equal(second.hospital_type, "Private");
  assert.equal(first.patient_age, "NONE");
  assert.equal(first.patient_location, "NONE");
});
test("live transcript keeps speakers separate, replaces repeated events and bounds session memory", () => {
  let lines = transcriptLine([], {
    source: "ai",
    event_id: 1,
    message: "Is oxygen available?",
  });
  lines = transcriptLine(lines, {
    source: "user",
    event_id: 1,
    message: "हाँ, available now",
  });
  assert.equal(lines.length, 2);
  assert.equal(lines[1].speaker, "Receptionist");
  lines = transcriptLine(lines, {
    source: "user",
    event_id: 1,
    message: "No, it is unavailable",
  });
  assert.equal(lines.length, 2);
  assert.equal(lines[1].text, "No, it is unavailable");
  assert.deepEqual(
    transcriptLine(lines, {
      source: "debug",
      event_id: 2,
      message: "private metadata",
    }),
    lines,
  );
  for (let i = 2; i < 200; i++)
    lines = transcriptLine(lines, {
      source: "ai",
      event_id: i,
      message: "Question " + i,
    });
  assert.equal(lines.length, 120);
  assert.equal(lines.at(-1)?.text, "Question 199");
  assert.deepEqual(
    transcriptLine([], { source: "user", event_id: 1, message: "  " }),
    [],
  );
  assert.equal(
    transcriptLine([], {
      source: "user",
      event_id: 1,
      message: "a".repeat(10000),
    })[0].text.length,
    4000,
  );
});
