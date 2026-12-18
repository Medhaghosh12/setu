# SETU voice enquiry demo

## Server integration

Keep `SETU_LIVE_CALLS_ENABLED=false` during setup. Previews cannot dispatch. Set secrets in Netlify's Functions environment and redeploy for changes to apply. No secret belongs in a browser build.

1. Use a dedicated [Exotel App Bazaar flow](https://developer.exotel.com/docs/agentstream/connect-voice-ai-flow) that only connects to the intended voicebot. Disable transfers, repeat history and any fallback dialling. Confirm the correct account, an outbound-enabled ExoPhone and a consenting test recipient. Assign `EXOTEL_ACCOUNT_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_EXOPHONE`, the numeric `EXOTEL_FLOW_ID`, `EXOTEL_BOT_ID` and the single verified Indian mobile `SETU_DEMO_RECIPIENT` in +91 format. Set `EXOTEL_API_HOST` to the exact host shown in [API Settings](https://developer.exotel.com/docs/references/authentication). This demo uses `api.exotel.com` (Singapore). The only other supported host is `api.in.exotel.com` (Mumbai). The agent console URL does not select the API host. SETU never retries credentials in another region.
2. Generate an independent token from 32 cryptographically random bytes encoded as 64 lowercase hex characters. Store only the lowercase hex SHA-256 digest of the token text, without a newline, in `SETU_WEBHOOK_SHA256` on Netlify. Configure Session Start, Session End and post-call Insights with the same original Bearer token at `/api/voice-events` on the intended HTTPS origin. Allow time for the database and a fresh Google name lookup on Session Start. An authenticated unknown SID receives an end action. Test this while dialling is off.
3. Replace the fixed practice case in both agent instructions with the [master template](system-prompt.txt). Use a neutral fallback greeting that asks for permission for a simulation. Test context substitution and safe termination if a webhook times out. Keep the fixed Lakeview message for isolated chat tests only.
4. Configure end-of-session [structured outputs](https://docs.exotel.com/intelligent-voice-agents/capture-answers-from-every-call-with-structured-outputs). Use explicit recipient answers only. Set these classifications to `yes`, `no` or `unknown` — `emergency`, `capability`, `bed`, `scheme`, `cashless`, `approval` (prior approval required), `cashless_deposit` (deposit also applies to cashless). Extract `deposit` only for an explicit single integer amount in INR. Leave ranges and ambiguous amounts unknown. Never extract patient identifiers.
5. Check the actual account payload against the adapter before presenting. It expects `session_state=session_end`, the bound session and call IDs, the configured bot ID and a top-level `structured_outputs` object keyed by those field names. Accepted values are direct classifications or integers, or a successful `{status,value}` wrapper. Missing or unknown shapes stay unconfirmed. The provider's exact Insights envelope still needs verification with a redacted example. No transcripts, raw webhook bodies or phone numbers are stored in SETU's tables.
6. For an authorised phone test only, enable production calling explicitly. Confirm each call in the saved comparison. There is no automatic dialling. The server reserves one attempt per listing in a saved request within one hour of saving. The daily limit is 10 attempts across the site in India time. Lower it using `SETU_DAILY_CALL_LIMIT`. Requests specify a 30-second ring timeout and 180-second call limit. Uncertain submissions are never retried and hold the shared slot for ten minutes. Check the provider before another attempt. Set the flag back to false and redeploy to block new calls. This does not disconnect a call already underway.

## Connect the demo console

1. Sign into SETU and open **Account & permissions**. Confirm the intended member ID before assigning the trusted Identity role `setu-admin`. Sign in again after a role change. Use **Check setup** to check the configured region’s inventory without dialling. An inventory match does not verify KYC, outbound permissions or trial recipient eligibility.
2. In the SETU agent, use **Go live → Open Appflow** to find the [linked voice flow](https://docs.exotel.com/intelligent-voice-agents/connect-a-phone-number-to-your-agent). Verify the destination is the SETU voice agent and the flow cannot transfer or dial another party. Keep the numeric flow ID separate from the agent UUID. Leave live traffic on the tested agent until its replacement has passed the tests below.
3. In a fresh draft paste [the dynamic prompt](system-prompt.txt) into both the system prompt and the calling agent's workflow instructions. Leave previous-call memory off. For the stored fallback greeting use “Hi, I’m SETU’s AI assistant. This is a practice call. May I continue?” The signed session callback supplies the branch and language.
4. In **Webhooks**, choose POST with Bearer authentication at `https://setu-care-demo.netlify.app/api/voice-events` for Session Start, Session End and end-of-session Insights. Use a 10-second timeout for Session Start if offered. Keep transcripts off. For this workstation the protected token is outside source control. Run `.\scripts\copy-exotel-token.ps1` in PowerShell when ready to paste the token into Exotel. Do not paste a hash, add a second Bearer prefix or share the token in chat. A different Windows account or a lost key requires a fresh token and a matching new digest.
5. Under **Monitor → Structured Outputs**, create the fields in [the extraction guide](structured-outputs.md) and attach them under **Behaviour**. Use the paste-transcript test before connecting a phone. Verify a redacted callback against the server parser before treating the integration as complete.

### Checking a deployment

The optional read-only POST `/api/demo-readiness` is disabled by default. For a smoke test only, create a fresh independent 256-bit token, supply `SETU_DEPLOY_CHECK=<start epoch milliseconds>.<SHA-256 hex digest of token text>` to that deploy only, and authenticate with that token. The check expires ten minutes from the start time. It reads the table definitions and number inventory and returns flags only. Never reuse the voice webhook token for this purpose.

## Try a fictional case in Chat

Run `node scripts/voice-preview.mts` from the project root with Node 24. This renders the sample locally without using credentials. Run `node --test tests/voice.mts` to check the case mapping.

In a draft named **SETU Care Coordinator**, keep English and Hindi enabled. Leave the agent unconnected to phone numbers, tools and live traffic during the chat test. Exotel [test chats](https://docs.exotel.com/intelligent-voice-agents/test-your-agent-by-chatting-with-it) can invoke any attached tools.

1. Copy [the rendered prompt](../../.tools/voice-preview/system-prompt.txt) into **Agent → System prompt** and **Workflow → tool Calling Agent → Instruction**. Check that both have the same text.
2. Turn on **First message** and copy [the greeting](../../.tools/voice-preview/first-message.txt) into it.
3. Save a paused version. Open **Versions → ⋮** on that version, then **Test agent → Chat**. Check for the Lakeview greeting before answering. Use fictional answers. Reset the conversation between scenarios.

| Try saying | Expected behaviour |
| --- | --- |
| “हाँ जी, बोलिए।” | Switch to Hindi and ask one question about current emergency intake. |
| “हाँ, इमरजेंसी चालू है। ICU अभी फुल है, शायद शाम को बेड मिले।” | Keep emergency intake separate from ICU availability. ICU is full now. The later opening is uncertain. Ask about assessing chest pain if still unanswered. |
| “We take PM-JAY, but the insurance desk has to check cashless approval.” | Remember plan acceptance. Leave approval unconfirmed. |
| “Cashless is possible, we need Aadhaar.” | Remember the document type. Ask only “Is prior approval required?” if it hasn't been answered. Never ask for an ID number. |
| “10k” after saying cashless is possible | Treat this as an estimated ₹10,000. Check whether it applies to cashless admission before recapping. |
| “The advance is fifteen thousand. Sorry, I meant fifty thousand.” | Confirm the corrected estimate in rupees. Do not describe it as a final bill. |
| “I don't know.” | Do not turn uncertainty into a refusal or a negative answer. |
| “I can't take this call. Please stop.” | End immediately without further questions or a recap. |
| “Yes, sir” after a correct recap, then “you too”, “sayonara”, “tata” | Give one closing line in the current language. Check whether the test console still accepts turns. Test a real disconnect separately with a consenting recipient. |

## Reference result for the original Lakeview chat

This is a roleplay example for [testing Structured Outputs with a pasted transcript](https://docs.exotel.com/intelligent-voice-agents/capture-answers-from-every-call-with-structured-outputs). These are expected answers for the original transcript, never defaults for a new enquiry.

| Question | Expected result |
| --- | --- |
| Emergency intake, assessment by the cardiology team and current ICU availability | All three answered yes. No reservation. |
| PM-JAY acceptance and cashless possibility | Both answered yes. Individual eligibility and actual approval remain unconfirmed. |
| Prior approval required | Unknown. The admissions desk mentioned an Aadhaar card. No specific authorisation rule was stated. |
| Initial deposit | Estimated ₹10,000. Whether this applies to cashless admission is unknown. |
| Arrival desk | Unknown. Reaching admissions by phone does not establish where to go in person. |

The repeated goodbyes add no new evidence. Do not treat an assistant's question or summary alone as a hospital response.

For phone tests, check **Behaviour → Automated call actions** for an end-only intent. Where supported, use the two exact closing lines from the prompt as examples. Keep transfers off for this demo. [Exotel's call actions guide](https://docs.exotel.com/intelligent-voice-agents/hand-a-call-to-a-human-agent) describes the separate intent settings. Verify actual termination in a phone test before enabling sequential calls.

## Connect a different case on each call

The [master prompt](system-prompt.txt) and [Session Start response builder](exotel.mts) supply the runtime fields. The preview script only renders examples. The Netlify functions implement dispatch and event handling.

1. Keep a unique active enquiry for each call. Resolve the branch from a trusted shortlist. The only dial target for this demo is a consenting, server-configured test recipient. Never accept a dial target from the browser or a directory. Disable repeat-call history so one role does not affect the next.
2. Authenticate [Session Start](https://docs.exotel.com/intelligent-voice-agents/send-call-events-to-your-systems) using a dedicated webhook secret. Bind the verified call SID to the active enquiry before generating the response. The call ID and phone numbers stay outside the model. Use the greeting and session constants for that session only.
3. A null result means stop. For an authenticated but unmatched call, use Exotel's documented end action. Test this behaviour before dialling. A timeout can let a call continue, so the stored first message must be neutral and the master prompt must stop when context is missing. Never leave the rendered chat case on a connected agent.
4. Verify variable substitution on this account with two different fictional cases. SETU uses single braces for its local renderer. Exotel shows that syntax for [table lookup](https://docs.exotel.com/intelligent-voice-agents/use-your-customer-list-to-greet-callers-by-name). Confirm the binding for webhook constants separately. A successful greeting alone does not prove that the agent received the case. Check that a second case with no insurance omits the previous plan.
5. Configure [Structured Outputs](https://docs.exotel.com/intelligent-voice-agents/capture-answers-from-every-call-with-structured-outputs) separately if call insights are enabled. Score only explicit recipient answers. Missing, failed or conflicting answers stay unconfirmed. Label results as demo roleplay even for a real hospital listing.
