import test from "node:test";
import assert from "node:assert/strict";
import {
  notification,
  submission,
  applyReceipts,
  type Delivery,
} from "../lib/whatsapp.mts";
import {
  exampleRequest,
  startExample,
  nextExample,
} from "../lib/whatsapp-rehearsal.mts";

test("draft and proposed Exotel template support both audiences and languages without personal data", () => {
  const variants = new Set();
  for (const audience of ["reporter", "recipient"] as const)
    for (const language of ["en", "hi"] as const) {
      const message = notification(audience, language);
      const url = new URL(message.draft);
      assert.equal(url.origin + url.pathname, "https://wa.me/");
      assert.deepEqual([...url.searchParams], [["text", message.text]]);
      assert.match(message.text, /SETU (demo|डेमो)/);
      assert.doesNotMatch(message.text, /https?:|\d|@|Lakeview|ICU|PM-JAY/i);
      if (audience === "recipient")
        assert.doesNotMatch(
          message.text,
          /hospital|sign in|comparison|अस्पताल/i,
        );
      variants.add(message.text);
      const [body] = exampleRequest(audience, language).whatsapp.messages;
      assert.deepEqual(body, {
        from: "demo-sender",
        to: "demo-" + audience,
        content: {
          type: "template",
          recipient_type: "individual",
          template: {
            name:
              audience === "recipient"
                ? "setu_demo_update"
                : "setu_demo_comparison",
            language: { code: language, policy: "deterministic" },
          },
        },
      });
      assert.equal(startExample(audience, language, false), null);
      let progress = startExample(audience, language, true)!;
      for (const state of ["submitted", "sent", "delivered", "read"]) {
        assert.equal(progress.state, state);
        progress = nextExample(progress);
      }
    }
  assert.equal(variants.size, 4);
});

test("a missing provider acknowledgement or rejection cannot become a delivery", () => {
  assert.equal(submission(202, {}).state, "unknown");
  assert.equal(submission(408, null).state, "unknown");
  assert.equal(submission(503, null).state, "unknown");
  assert.equal(submission(401, null).state, "failed");
  assert.equal(
    submission(202, { metadata: { total: 1, failed: 1, success: 0 } }).state,
    "failed",
  );
  const incomplete = {
    http_code: 202,
    metadata: { total: 1, success: 1, failed: 0 },
    response: {
      whatsapp: { messages: [{ code: 202, status: "success", data: {} }] },
    },
  };
  assert.equal(submission(202, incomplete).state, "unknown");
  const failed = nextExample(startExample("reporter", "hi", true)!, true);
  assert.equal(failed.state, "failed");
  assert.deepEqual(nextExample(failed), failed);
});

test("ignore malformed, unrelated, duplicated and stale delivery reports", () => {
  const submitted: Delivery = { state: "submitted", sid: "fixture-a" };
  const dlr = (code: number) => ({
    sid: "fixture-a",
    callback_type: "dlr",
    exo_status_code: code,
  });
  const apply = (d: Delivery, ...messages: unknown[]) =>
    applyReceipts(d, { whatsapp: { messages } });
  assert.equal(
    apply(
      submitted,
      null,
      { ...dlr(30002), sid: "fixture-b" },
      { ...dlr(30002), callback_type: "icm" },
      dlr(30042),
      dlr(30001.5),
    ),
    submitted,
  );
  const delivered = apply(submitted, dlr(30001), dlr(30002));
  assert.equal(delivered.state, "delivered");
  assert.equal(apply(delivered, dlr(30002), dlr(30001), dlr(30008)), delivered);
  assert.equal(apply(submitted, dlr(30003), dlr(30002)).state, "read");
  assert.equal(apply(submitted, dlr(30008), dlr(30002)).state, "failed");
});
