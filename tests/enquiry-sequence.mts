import test from "node:test";
import assert from "node:assert/strict";
import { followingEnquiry } from "../lib/enquiry-sequence.ts";
import type { Item } from "../lib/enquiries.ts";
test("conversations advance only after extraction, pause on failure, and finish after the final hospital", () => {
  const row = (id: string): Item => ({
    id,
    position: 1,
    name: id,
    state: "unsent",
    answers: null,
    updated: null,
  });
  const first = row("first"),
    second = row("second");
  assert.deepEqual(followingEnquiry([first, second], "first"), {
    status: "waiting",
  });
  for (const state of [
    "reserved",
    "connected",
    "processing",
    "failed",
    "uncertain",
  ] as const) {
    first.browser = { id: "s", state, answers: null, range: null, updated: "" };
    assert.deepEqual(followingEnquiry([first, second], "first"), {
      status: "waiting",
    });
  }
  first.browser = {
    id: "s",
    state: "done",
    answers: { bed: "yes" },
    range: null,
    updated: "",
  };
  assert.deepEqual(followingEnquiry([first, second], "first"), {
    status: "next",
    id: "second",
  });
  second.browser = {
    id: "s2",
    state: "done",
    answers: { bed: "no" },
    range: null,
    updated: "",
  };
  assert.deepEqual(followingEnquiry([first, second], "second"), {
    status: "complete",
  });
  const third = row("third");
  assert.deepEqual(followingEnquiry([first, second, third], "second"), {
    status: "next",
    id: "third",
  });
});
