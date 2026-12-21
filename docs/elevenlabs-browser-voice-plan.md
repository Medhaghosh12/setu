# SETU browser voice implementation plan

Researched 20 December 2026. This is a proposed implementation, not a completed integration.

## Decision and scope

Use one private ElevenLabs Agent through its React SDK and WebRTC. Start one independent browser conversation for each saved hospital enquiry. The presenter roleplays the admissions desk, sequentially. Save provider-derived structured answers to the existing Postgres database and update the existing comparison.

Retain Exotel as a separate, disabled phone provider. Do not introduce Twilio, telephone numbers, a second database, a second transcription service, a custom speech server or another LLM call to extract answers. Browser audio travels directly between the device and ElevenLabs.

A successful demo means two distinct hospital conversations produce different answers in the correct columns, survive refresh, and preserve unknowns. Mark every result as Browser roleplay with its timestamp. Real discovery does not turn the practice replies into hospital confirmations.

## Verified platform behavior

- The React SDK supports authenticated WebRTC, browser microphone conversations and a conversation ID from startSession. Load the SDK only when the presenter opens the voice panel.
- GET /v1/convai/conversation/token returns both token and conversation_id. Reserve and bind the ID on the server before returning credentials to the browser.
- Browser SDK conversations accept dynamic variables directly. ElevenLabs' conversation initiation webhook is for supported telephony and messaging channels and does not run for SDK conversations.
- Post-call transcription webhooks contain analysis.data_collection_results and conversation metadata. HMAC authentication is available. Provider analysis arrives after the conversation.
- Webhook retries are disabled by default. Enable retries and handle repeated deliveries idempotently. Documented retries apply to 5xx responses.
- Data collection supports strings, booleans and numbers. Use explicit tri-state strings for yes/no questions and validate strictly. Do not use false to represent unanswered.
- End call and language detection are available system tools. Configure English and Hindi with a suitable multilingual voice.
- A provider-side maximum duration is available. Proposed initial value is 180 seconds.
- Current React documentation requires a ConversationProvider around useConversation. Check installed SDK types before implementing.
- A documented older LiveKit handshake problem required livekit-client 2.16.1. Inspect the installed SDK and test first. Apply a compatibility override only if still needed, and record its reason.

Sources
- https://elevenlabs.io/docs/eleven-agents/libraries/react
- https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get-webrtc-token
- https://elevenlabs.io/docs/eleven-agents/customization/personalization
- https://elevenlabs.io/docs/eleven-agents/customization/personalization/dynamic-variables
- https://elevenlabs.io/docs/eleven-agents/workflows/post-call-webhooks
- https://elevenlabs.io/docs/eleven-api/resources/webhooks
- https://elevenlabs.io/docs/eleven-agents/customization/agent-analysis/data-collection
- https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow
- https://elevenlabs.io/docs/eleven-agents/customization/tools/system-tools
- https://elevenlabs.io/docs/changelog/2026/5/18

## Existing code to reuse and limitations

Reuse Identity login, saved shortlists, ownership checks, profile preferences, Google display-name resolution, the enquiry field definitions and the comparison UI. Every signed-in user can run browser roleplay; telephone calling retains separate admin/calling permissions.

Review lib/voice/system-prompt.txt and structured-outputs.md as the behavioral baseline. Extract reusable case validation from practiceCase without changing Exotel's API contract.

The present call_usage primary key allows one phone attempt per hospital enquiry, reserve_demo_call serializes telephone requests, and history joins those telephone records directly. Do not squeeze browser attempts or ElevenLabs IDs into call_sid. Add a browser session table and an explicit history adapter.

The existing events.answers helper expects an Exotel extraction wrapper with status and value. ElevenLabs uses a different wrapper. Implement its parser separately, then reuse shared rules for insurance and clinical unknowns.

scripts/local-api.mts currently serves discovery and the simulation only. A local browser page alone cannot exercise authenticated session issuance, the account database and a public webhook. Add the necessary local handlers/test server or use a functioning preview backend.

## Phase 0 — Verify infrastructure and account before paid audio

1. Verify authenticated account APIs and Postgres on the exact preview origin. Check Identity redirects, allowed origins, environment scopes, migrations and public webhook reachability.
2. Netlify production credits are exhausted. A working static preview does not establish working Identity, database or Functions. Run these checks before enabling sessions.
3. If the preview backend works, use it for implementation. If it is paused, complete fixture-based development, then restore or migrate the backend before the live acceptance test. Hosting migration is a separate task.
4. Inspect the connected ElevenLabs workspace, agent permissions, available voice/LLM choices, balance, WebRTC access and applicable retention settings. Do not assume the app connection provides a runtime API key.
5. Use a dedicated scoped ElevenLabs API key in server Functions. Never put it in NEXT_PUBLIC variables, local browser storage or Git.

Completion gate is a saved signed-in enquiry, working database write/read and reachable authenticated provider APIs. No repeated research is needed unless these checks expose a changed contract.

## Phase 1 — Configure one agent

Create SETU Browser Demo as a private agent, separate from Exotel. Save its prompt, analysis definitions and a sanitized configuration manifest in lib/voice/elevenlabs/.

Dynamic variables are hospital_name, reported_context, specialty, bed_type, insurance_plan, opening_language and mode=SETU_DEMO. Use validated snapshots from saved enquiries. Do not send location, wallet files, patient names, membership IDs, user email or a hospital phone number.

Start by identifying the AI and asking permission for the admissions-desk roleplay. Ask one question at a time. Retain conditional questions, insurance opt-out, distinction between acceptance/cashless/preauthorisation, amount clarification and the final recap. Configure end_call to finish once after the recap or immediately on refusal. Test the farewell loop from the previous Exotel chat.

Enable only the override fields actually needed, such as initial language. Keep prompt/model/voice/max-duration overrides disabled for clients. Browser dynamic variables remain client-visible and potentially editable. They are case data, never authorization. Compare returned case fields against the saved snapshot before storing results.

Use a fast, economical model available in the workspace. Test English and Hindi before choosing it. Coding-model settings and the agent's runtime model are separate decisions.

Disable audio webhooks. Avoid retaining transcripts or audio in SETU. Verify ElevenLabs retention separately, allowing sufficient analysis retention for results and recovery.

## Phase 2 — Session storage and API

Add an additive SQL migration for browser_voice_sessions with
- id UUID primary key and enquiry_id foreign key
- owner_id linked to the account, validated against the enquiry's owner
- provider fixed to elevenlabs and transport fixed to browser
- conversation_id unique, agent_id, configured version/branch where available
- canonical case snapshot JSON, state, created/updated/ended timestamps
- token reservation deadline, active-session deadline and reconciliation timestamp
- validated answers JSON and optional validated deposit range JSON
- sanitized error code and provider event timestamp
- active lease flag, with a partial unique index per owner while active

Use one active audio lease per account across tabs. Hold the lease before requesting a provider token, bind the provider conversation ID transactionally, then return the short-lived token. Never store or log that token. Expired unused reservations and provider startup failures release their lease through bounded cleanup on the next request.

A separate latest-attempt pointer or deterministic sequence selects the visible browser result. Preserve earlier attempts for history. Late callbacks for older attempts cannot replace the latest attempt.

Proposed endpoints
- POST /api/browser-voice/session with enquiryId and explicit roleplay confirmation
- POST /api/browser-voice/session/:id/end for client-reported end/disconnect, without any answer fields
- GET /api/browser-voice/session/:id for owner-only status and normalized answers
- POST /api/browser-voice/session/:id/reconcile for bounded provider recovery
- POST /api/elevenlabs-events for provider webhooks

Session creation checks login, owner, browser-voice switch, approved origin, quota and active lease. All signed-in users have browser presenter access. Resolve the hospital and case server-side. Ignore arbitrary agent IDs, hospital names and conversation IDs supplied by clients.

Use idempotency for repeated start submissions. If the provider call times out ambiguously, mark uncertain and require reconciliation or lease expiry. Do not silently mint another paid session.

Proposed configuration
- ELEVENLABS_API_KEY
- ELEVENLABS_AGENT_ID
- ELEVENLABS_WEBHOOK_SECRET
- optional ELEVENLABS_AGENT_VERSION_ID or branch identifier
- SETU_BROWSER_VOICE_ENABLED=false initially
- SETU_BROWSER_VOICE_ALLOWED_ORIGINS as exact approved origins
- SETU_BROWSER_VOICE_DAILY_LIMIT=10 initially

Provider max duration is 180 seconds. These are proposed demo defaults, adjustable after one measured conversation. Local reservation expiry does not revoke provider credentials. Enforce paid duration and concurrency on the agent too.

## Phase 3 — Browser panel and multiple hospitals

Add Start browser demo beside each saved hospital. Show the hospital, language and practice questions before activation, plus a short explanation that the presenter will answer as that hospital.

On explicit Start, request microphone permission before minting credentials. Stop any temporary permission-check stream. Create the reservation and connect using the returned conversation token and validated case variables. Check the SDK's conversation ID against the server's reserved ID.

Provide microphone mute, output volume, End conversation and clear connecting/listening/speaking states. Use SDK audio events for these indicators. End microphone capture on disconnect, close, logout, navigation and component cleanup. End SDK sessions on partial startup failure too.

Use an inline or accessible dialog panel in SETU's current visual language. Lazy-load the audio SDK. Respect reduced motion. Browser permissions require HTTPS or localhost. Test actual mobile playback and microphone behavior.

Keep separate states for connection and analysis
Ready → Connecting → Speaking/listening → Conversation ended → Processing answers → Answers ready.
Errors include microphone denied, connection failed, interrupted, provider unavailable and analysis pending/unavailable. A client callback can update connection state but cannot certify results.

Handle hospitals sequentially with an explicit next-hospital action. Hospital A may finish audio while analysis is still pending, allowing Hospital B to start once A's provider end is established. All five saved enquiries retain their own attempt and result IDs.

No automated fake receptionist, parallel microphone sessions or cross-hospital conversation reuse. Reloading shows stored session status and results. An abandoned session does not reconnect automatically.

## Phase 4 — Structured answers and webhook

Configure eleven data collection items
- emergency, capability, bed, scheme, cashless, approval and cashless_deposit as strings restricted by parser to yes/no/unknown
- deposit as an integer in INR, nullable when absent or unclear
- deposit_min and deposit_max as integers for an explicitly quoted INR range
- practice_valid as yes/no/unknown for confirmed roleplay at the intended branch

Extract respondent statements only. Do not infer availability from a greeting, departments from names or approval requirements from an Aadhaar request. Explicitly convert 10k/दस हज़ार to 10000. Zero requires explicit no deposit. Reject negative, nonfinite, implausible or conflicting values.

Do not collapse ranges into one exact price. Extend normalized browser-result types and the existing comparison renderer to support a range. Unknown, conditional or conflicting costs remain visibly qualified or unknown. Never rank roleplay data as verified clinical suitability.

For webhooks
1. Limit request size and verify ElevenLabs-Signature using the official server SDK over raw bytes before parsing.
2. Verify the configured agent and reserved conversation. Match expected case variables and enabled overrides against the stored snapshot.
3. Ignore irrelevant fields and unrelated event types. A provider call_successful flag never establishes bed availability.
4. Accept final analysis only from a completed conversation or a completed provider-detail lookup.
5. Parse the ElevenLabs value wrappers, then apply common insurance and unknown rules.
6. Save answers, attempt status and event receipt atomically. Acknowledge only after durable handling.
7. Duplicate delivery is a no-op. Old attempts cannot overwrite newer ones. Return 5xx for transient storage failure so enabled retries can work. Invalid authentication returns an error.
8. An unbound conversation produces no writes. A context mismatch produces no answers.
9. Do not log raw callback bodies, tokens, audio or transcripts.

Do not use a browser transcript, fake success state or a second LLM extraction call to fill the comparison. If optional live captions are added later, distinguish them from final answers.

## Phase 5 — Comparison updates and recovery

Extend lib/enquiries.ts with provider, mode, attempt ID, browser session state and result timestamps. Map the browser session record into the existing saved comparison without pretending a telephone call occurred.

Poll only the selected active or processing comparison, initially every 2 seconds and then every 5 seconds. Pause when hidden or signed out. Stop after a bounded wait and expose Refresh status. Do not add WebSockets/Supabase realtime infrastructure for database updates.

If analysis is delayed, reconcile through GET /v1/convai/conversations/{conversation_id} on the server, only for a bound owner session and after a cooldown. Feed a completed response through the same validator. Do not list every conversation or continually rerun analysis. A client end event starts waiting, never marks answers ready.

Keep the WhatsApp flow manual and user-triggered after usable results. Do not enable automatic WhatsApp as part of this change.

## Files and implementation order

1. Save agent prompt and output contract under lib/voice/elevenlabs/.
2. Add browser session migration under netlify/database/migrations/.
3. Add lib/coordination/browser-voice.mts for reservation and provider access, and elevenlabs-events.mts for validation and mapping.
4. Add browser-voice and elevenlabs-events Functions.
5. Update lib/enquiries.ts, store history selection and account response capabilities.
6. Add components/BrowserVoice.tsx with lazy-loaded SDK panel and small scoped CSS.
7. Wire app/enquiries/page.tsx to browser actions, status polling and result provenance.
8. Add relevant provider fixtures, SQL tests and browser tests.
9. Update .env.example, README and a short setup runbook.

Read installed Next.js guides before editing and pin tested SDK versions in the lockfile. Keep all current uncommitted UI changes. This plan does not push, deploy or alter provider accounts.

## Verification and acceptance gates

First complete a fixture vertical slice with no paid sessions
- Two hospital enquiries with different outcomes map correctly.
- Cross-user access, double start, concurrent tabs and arbitrary conversation IDs are rejected.
- Webhook signature, tampering, duplicate, stale and out-of-order deliveries behave correctly.
- Provider initiation timeout, API quota failure and database failure do not invent results.
- English/Hindi fixtures, skipped insurance, unknowns, full ICU, preauthorisation ambiguity, zero and ranged deposits pass.
- Browser tests cover permission denial, start/end cleanup, mobile layout, keyboard focus, refresh and processing timeout.

Then do one real English microphone session with explicitly authorized ElevenLabs usage. Confirm all four gates before proceeding
1. Valid server reservation and provider conversation ID.
2. Audible two-way conversation with the right hospital case.
3. Authenticated callback or verified provider-detail recovery.
4. Saved answers in that hospital's column after a refresh.

Only then run one contrasting second hospital and a short Hindi test. Test one completed flow in desktop Chrome and one actual mobile browser. Mocked microphone tests do not prove real audio quality.

Final demonstration
A patient location produces a real shortlist. The presenter roleplays two independent hospital desks. The comparison shows their different practice replies, unknowns and costs. The chosen update opens the existing WhatsApp draft.

## Effort and token budget

Use the researched plan as the handoff. Implement sequentially in the existing project. Use Medium effort for types, UI, fixtures and normal integration code. Use High for transaction/session binding, webhook verification and one final review. No need for XHigh or research repeated at every step.

Available coding model names and performance were not verified. The earlier exact GPT-5.6 recommendation was a judgment, not benchmark evidence. Test the chosen model on the first fixture vertical slice, and escalate only if it cannot satisfy the acceptance gates.

Unverified items are the connected workspace's balance and enabled features, exact SDK version compatibility, actual webhook payload from our agent, mobile audio behavior and the paused Netlify team's backend availability. They are the early checks and live acceptance gates, not reasons to rewrite the platform now.
