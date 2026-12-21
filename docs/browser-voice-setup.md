# SETU browser voice

The implementation uses the saved comparison under Account. Any signed-in user opens Start browser demo for a hospital, confirms microphone permission and speaks as its admissions receptionist. Each hospital gets an independent ElevenLabs conversation. Results are explicitly labelled Browser roleplay.

The presenter preview is https://browser-voice--setu-care-demo.netlify.app/enquiries/. Runtime checks on 21 December 2026 confirmed the database schema, agent access and WebRTC token issuance. Browser voice is restricted to this preview origin. The signed result webhook is configured for the SETU agent only, with audio and full-transcript delivery disabled. A signed synthetic event returned HTTP 200 and an unsigned event returned HTTP 401. The synthetic event used an unbound conversation ID and wrote no hospital results. No live audio conversation has yet been verified. The bounded server-side lookup remains available for recovery.

The agent is SETU Browser Demo, ID agent_3801maabwddwfs5bb311p544yk6t. Its configuration summary is in lib/voice/elevenlabs/agent.json. The prompt and fifteen extraction fields are beside it. The runtime model is GPT-5.4-mini. The selected voice is Alisha – Soft and Engaging (`ftDdhfYtmfGP0tFlBYA1`), at speed 0.95. English, Hindi, Bengali, Kannada and Tamil are configured. The catalogue identifies the voice as Indian English; a specific South Indian accent is a delivery preference, not a verified guarantee. Voice quality and pronunciation require a live human audition in each language.

Every configured language preset uses the same English hospital-identity opening, including sessions with an existing Hindi opening preference. The receiver's clearly spoken or explicitly requested language controls subsequent language_detection calls; switching remains enabled throughout the session. Brand names or isolated yes/no answers should not cause unwanted switches. Hospital context and answered questions are preserved. All fifteen extraction descriptions interpret the five languages and mixed replies, while emitting canonical English yes/no/unknown values and numeric INR for the existing comparison schema. Raw transcript display remains in the language spoken and is not persisted by SETU. The provider's conversation summary language is English. This enables configuration, not proof of live recognition accuracy or translation quality; no new language is advertised as human-validated.

The current opening confirms the hospital directly, without a spoken demo introduction. The app provides the practice disclosure before Start. The agent answers truthfully if asked its identity or whether the scenario is real. The `practice_valid` extractor accepts confirmed hospital identity plus answering as its admissions desk, without requiring another spoken roleplay-consent exchange. End-call pre-tool speech is forced to a single closing thank-you in the current language, followed by disconnection; the prompt forbids offers of additional help.

The speech rules now require first-person singular in all five languages, one question per turn, a silent checklist that accepts out-of-order answers, and one clarification after an unclear reply before considering closure. Concrete hospital names, age 32 and the ₹50,000 example threshold are not imported into the dynamic prompt. The browser case supplies a private `max_deposit_inr` (zero retained; unlimited/skipped → NONE) and an explicitly requested `blood_group`; `care_for` stays unspecified rather than inventing kinship. The agent asks the hospital's amount first and never volunteers a positive private ceiling. Government branches skip money questions. Daily rates, deposits and total treatment estimates must not be conflated. Closure is one brief thank-you in the active language followed by end_call, with no offer of additional help. Optional patient identity remains a narrow exception to the general no-identifiers rule: confirmed intended hospital, requested name/age only, supplied values only.

The revised flow is discovery → Save shortlist → hospital enquiry workspace. Guests may sign in and return to their preserved search. The workspace offers Start next hospital enquiry and an independent voice panel for each branch. The panel displays live SDK transcript events, with bounded in-memory history; closing or switching hospital discards that display. Raw transcripts and audio are not saved in SETU. Only provider-verified structured practice answers enter the persistent comparison. Oxygen, ventilator, blood and separate estimated treatment cost are included. Government branches skip cost questions, with server-side cost exclusion as well.

## Server environment

Optional patient name and age are now captured on the patient/location step and saved with each signed-in enquiry in `search_requests.preferences` (existing JSONB); no schema migration is required. Both automatic nearest-two preparation and manual saving carry the fields. The server validates names and integer ages from 0 through 120. Blank and missing values remain unspecified; zero is preserved. Choosing a different patient clears the previous details. Guest input remains in browser session storage until a signed-in enquiry is saved.

`browserCase` supplies `patient_name` and `patient_age` as server-owned dynamic variables; a missing value becomes `NONE`. Name/age are also retained in the existing protected browser-session case snapshot. The form and privacy page disclose account storage and sharing with ElevenLabs. The agent may answer only after confirming the intended hospital and only when that detail is requested; it must never invent a missing name/age, infer gender, or give policy/identity numbers. Exact location remains excluded. Legacy Exotel's seven-variable contract is unchanged; this identity-answer behaviour applies to the browser agent. Existing records without identity fields continue to work.

Add these to the Functions environment in the deployment context being used. Never prefix secrets with NEXT_PUBLIC.

- ELEVENLABS_API_KEY from the same ElevenLabs workspace, scoped to ElevenAgents Write
- ELEVENLABS_AGENT_ID=agent_3801maabwddwfs5bb311p544yk6t
- ELEVENLABS_WEBHOOK_SECRET from the signed webhook, when configured
- SETU_BROWSER_VOICE_ALLOWED_ORIGINS=https://browser-voice--setu-care-demo.netlify.app
- SETU_BROWSER_VOICE_DAILY_LIMIT=0 (no daily cap; positive values optionally restore a cap)
- SETU_BROWSER_VOICE_ENABLED=false until readiness and provider access pass

Every signed-in user can run browser roleplay sessions for their own saved hospital enquiries. Ownership checks and one active session per account still apply. The daily cap is disabled using migration `20261222120000_browser_voice_unlimited.sql` and the setting above. The ElevenLabs agent uses daily_limit=-1 (unlimited); workspace credits, concurrency and conversation duration limits still apply. Telephone calling stays disabled independently and retains its existing Identity roles and can_call permission.

The API key, credentials and runtime flags are separate from the ChatGPT ElevenLabs plugin connection. Reconnecting the plugin does not update a stored Netlify runtime key. Manual draft deployments use Functions settings available to their actual context. The current signing secret and browser settings are available in the Functions scope, with exact-origin checks restricting browser sessions to the approved preview. Node Functions read settings through process.env, with a compatibility fallback to Netlify.env.

Deploy updates with `npm run deploy:browser-preview` using an authenticated Netlify CLI. The script carries the non-secret browser settings onto every manual preview deploy and checks runtime readiness afterwards. CLI `--env` overrides belong to a single deploy and are not inherited by later updates. Keep `ELEVENLABS_API_KEY` and `ELEVENLABS_WEBHOOK_SECRET` in the project's Functions environment. The signed-in account API reports a browser-specific availability status; telephone calling availability never controls the browser demo notice.

For this preview, the webhook signing secret has also needed a deploy-only override. Supply it through the deploying process's `ELEVENLABS_WEBHOOK_SECRET` environment variable, never as source code or a committed file. The helper stops before deploying if the secret is absent, passes it to Netlify as a masked secret, and checks that the deployed webhook is configured. `NETLIFY_CLI_ENTRYPOINT` can point to the installed CLI's `bin/run.js` when it is not on PATH.

If the protected readiness diagnostic returns 404, the helper reports that limitation and verifies signed and unsigned callback handling using an unbound event that cannot write hospital results. This fallback does not establish provider access or live microphone behavior. Check the signed-in browser status and perform a human voice test separately.

## Database and preview

The additive migration is netlify/database/migrations/20261221090000_browser_voice.sql. It creates browser_voice_sessions and reserve_browser_voice. Netlify should apply it to the preview database as part of deployment. Do not manually edit or rerun already applied migrations.

The browser session code and webhook handler need live Functions, Identity and Postgres. A static preview alone cannot provide them. The protected demo-readiness function reports the browser schema and provider agent-access HTTP status. Its deploy-check authorization expires after ten minutes.

A paused Netlify backend must be restored or migrated before a live voice test. Fixture-based development and tests do not require paid audio.

## Results

POST /api/browser-voice accepts start, connected, ended and reconcile actions. It resolves owned cases server-side, obtains a WebRTC credential and saves the provider conversation ID before returning it. Tokens are never persisted. A failed ambiguous startup retains its lease and cannot automatically start a second paid session.

Connected and ended reports from the browser supply no answers. Only a verified provider webhook or a server-side lookup of the bound conversation supplies results. The comparison polls its account record and performs bounded provider recovery while visible. Manual Check voice result remains available.

POST /api/elevenlabs-events verifies ElevenLabs-Signature over the raw body. Configure a signed post-call transcript webhook with retries, and attach it only to the SETU agent. The approved destination is https://browser-voice--setu-care-demo.netlify.app/api/elevenlabs-events. Audio events are unnecessary. An ElevenLabs plugin permission to manage webhooks is separate from the runtime key.

Do not set a workspace-wide callback for unrelated agents. Do not store raw webhook bodies, transcripts or audio in SETU. The provider agent currently retains analysis for one day with audio recording disabled.

The parser requires affirmative agreement to roleplay the intended branch. Missing, conflicting and ambiguous answers stay unknown. Exact deposits and valid INR ranges remain separate. Later callback retries cannot alter a completed attempt. A newer attempt is selected independently in the comparison.

## Verification

Run npm run check, npm run test:backend, npm run build and npm test.

Backend tests use local disposable Postgres and injected provider responses. The browser tests cover two hospital results, responsive dialog layouts, microphone denial, protected startup failure and persistence after refresh.

These checks do not prove live microphone transport, voice naturalness, production authentication or provider billing. Complete one English conversation, a contrasting second hospital and a short Hindi conversation after runtime readiness passes. Test microphone behavior on an actual mobile browser too.

The installed React SDK uses ConversationProvider and its startSession returns void. The implementation binds through onConnect and checks its conversationId. Avoid following an older hook example that assumes the React hook returns a conversation ID promise.

Only browser conversations are added here. The Exotel integration, real discovery and manual WhatsApp draft remain available under their existing controls.
