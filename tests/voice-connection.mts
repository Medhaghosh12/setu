import test from "node:test";
import assert from "node:assert/strict";
import { voiceFailureMessage } from "../lib/voice-connection.ts";
test("provider initialization failures never read as successful completion or leak diagnostics", () => {
  assert.match(voiceFailureMessage({reason:"error",message:"The AI agent you are trying to reach is not available.",closeCode:3000})!,/No enquiry was completed/);
  assert.match(voiceFailureMessage({reason:"error",message:"quota_exceeded: insufficient credits"})!,/credit balance/);
  assert.match(voiceFailureMessage({reason:"agent"},false)!,/before the agent spoke/);
  assert.equal(voiceFailureMessage({reason:"agent"},true),undefined);
  assert.equal(voiceFailureMessage({reason:"user"},false),undefined);
  assert.ok(!voiceFailureMessage({reason:"error",message:"private diagnostic payload"})!.includes("private diagnostic"));
});
