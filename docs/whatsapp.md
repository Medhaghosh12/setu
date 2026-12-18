# WhatsApp delivery after the comparison

## Try the demo now

Open the [WhatsApp demo](https://setu-care-demo.netlify.app/rehearsal/?step=whatsapp) or finish a successful voice rehearsal. **Try WhatsApp update** also appears after comparing sample replies and on saved comparisons with usable results when no demo call is running. A failed or unanswered call on its own never unlocks an update.

1. Choose **Reporter** or **Other recipient** and English or Hindi. These choices only change the fixed practice text. No search or account data goes into a draft.
2. To try a [manual draft](https://faq.whatsapp.com/5913398998672934/), choose **Open WhatsApp draft**. This opens WhatsApp with only the sample text. Pick your own chat and send there if desired. SETU never chooses a number, sees your contacts or receives a delivery receipt for this action. The existing homepage share remains separate.
3. For an entirely offline test, skip the draft link. Check the simulated opt-in, choose **Simulate submission**, then advance through the test receipts or choose **Simulate failure**. This does not record real consent. Changing the audience or language or closing the dialog clears the test. No requests go to Exotel or WhatsApp.

## Reusing the code

`lib/whatsapp.mts` holds the four message variants, the proposed Exotel template content and parsers for a single [message acknowledgement](https://developer.exotel.com/docs/whatsapp-api/api-reference/send-message) and [delivery reports](https://developer.exotel.com/docs/whatsapp-api/api-reference/status-codes). The template names `setu_demo_comparison` and `setu_demo_update` are proposals. No templates have been submitted by this app. Keep the approved language codes, names and preview text in sync.

`lib/whatsapp-rehearsal.mts` supplies fictional addresses and provider responses. Never send this fixture or use its opt-in flag as authorisation. The eventual server integration should construct its own request with a verified destination and the shared template content. Authenticate reports and look up the account and message before applying the parser. The parser alone cannot authenticate a webhook. The manual draft remains independent of these statuses.

Run `npm run test:backend` for the provider cases. Run `npm run build` then `npm test` for the browser checks. No WhatsApp credentials are needed for these tests.

## Remaining provider setup

Use [Exotel WhatsApp](https://developer.exotel.com/docs/whatsapp-api/overview) alongside Exotel Voice. Verify WhatsApp access separately, onboard a WhatsApp Business sender and confirm its account, API region, credentials and delivery callback configuration. The ExoPhone and a successful voice API call do not establish WhatsApp access. Use a server function and the regional `POST /v2/accounts/{account_sid}/messages` API. No additional database or voice provider is needed.

Submit a [message template](https://developer.exotel.com/docs/whatsapp-api/api-reference/templates) for the requested service update, with English and Hindi variants. Check the actual approved category, cost and sender limits before enabling. Use an approved template for proactive notifications. A voice call does not start a WhatsApp service conversation. Follow the [WhatsApp Business Messaging Policy](https://business.whatsapp.com/policy), including consent and opt-out requirements.

## Recipient and trigger

1. On the saved comparison offer an optional **Send WhatsApp update** action. Default to no message. The reporter can choose their own verified WhatsApp account or a separately verified recipient who has agreed to receive updates. A reporter cannot opt someone else in. Record purpose, consent time, language and withdrawal against the intended destination.
2. For the first demo, enable one consenting test recipient configured independently of the voice number. The server maps the recipient choice to the allowed destination. Never accept a free-form destination at dispatch, reuse a hospital listing, infer ownership from Google sign-in or send to the voice recipient by default.
3. After the presenter finishes comparing, show the exact message and masked destination. Require explicit confirmation once per saved comparison and recipient. Check ownership, active consent, presenter permission, expiry, an independent messaging switch and a quota on the server. A disabled switch, revoked consent, unanswered calls or no usable replies must prevent sending. Do not enqueue on individual voice events.
4. Send a minimal notification. Do not include names, symptoms, insurance, Aadhaar, location, documents, call audio, transcripts, hospital assertions or an access token. The reporter opens their signed-in dashboard. For another recipient use a generic notification only until per-recipient, revocable access exists. Do not share the reporter's private dashboard with them.

Reporter template for the demo

> SETU demo · Your sample hospital comparison is ready. Open SETU to review the practice replies. No bed has been booked.

For an authenticated reporter, a future approved template can add a fixed **View comparison** button to the SETU sign-in page. The other recipient gets a generic update.

> SETU demo · The person coordinating this demo has an update for you. Please contact them for details. No booking has been made.

## Delivery and failure handling

Use the existing Postgres database for a consent record and a delivery ledger. Reserve a unique send per request, recipient and notification type before submission. Store minimal metadata, an opaque destination reference, provider ID and timestamps. Keep raw phone numbers, message bodies and callback payloads out of logs. Authenticate delivery reports separately from voice, verify the account and match by provider message ID. If the receipt cannot be authenticated, leave delivery unverified.

Distinguish submission, sent, delivered, read and failure. A successful HTTP response alone never means delivered. Handle duplicates and out-of-order updates without downgrading a confirmed state. Do not automatically retry an ambiguous network timeout. Honour withdrawal immediately, including before any queued send. A messaging failure must leave the comparison accessible.

Before enabling automatic delivery, add integration tests for verified ownership and withdrawal, wrong account, expired request, concurrent submissions, callback authentication, replay, partial results, rejection, missing receipts and secret-free browser payloads. Test a real provider message only after separate send approval.
