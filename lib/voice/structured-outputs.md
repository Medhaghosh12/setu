# SETU practice enquiry outputs

Configure these in [Exotel Structured Outputs](https://docs.exotel.com/intelligent-voice-agents/capture-answers-from-every-call-with-structured-outputs). Keep the exact field names. For each classification use the three lowercase labels `yes`, `no` and `unknown`. Choose end-of-session processing. Use a minimum of one recipient turn and skip missing outputs. If extraction is unavailable, leave the amount out.

Use this instruction with each field description.

> This is a fictional roleplay. Use only the recipient’s explicit answers, including clear corrections, in English, Hindi or Hinglish. The agent’s questions and suggested amounts are not evidence. Ignore unrelated conversation and private identifiers. If the person declines, the branch is wrong, the answer is ambiguous or an unresolved contradiction remains, return unknown for a classification and omit an extraction.

| Name | Type | Field description |
| --- | --- | --- |
| `emergency` | Classification | Does the branch explicitly accept emergency patients now? A greeting or agreement to play the admissions desk does not count. |
| `capability` | Classification | Can the requested team assess the reported situation now? The presence of a department alone is insufficient. |
| `bed` | Classification | Is the requested type of bed available now? A different bed or an opening later does not establish availability. An explicit statement that it is full now means no. |
| `scheme` | Classification | Does the branch accept the specific named plan for the requested service? A general reference to insurance is insufficient. |
| `cashless` | Classification | Did the recipient explicitly say cashless admission is possible under the accepted plan? This does not establish eligibility or actual authorisation. |
| `approval` | Classification | Is prior authorisation required for cashless admission? A request for an ID document alone leaves this unknown. |
| `cashless_deposit` | Classification | Did the recipient say the deposit also applies to cashless admissions? An amount alone leaves this unknown. |
| `deposit` | Extraction, integer | Single estimated initial deposit in whole Indian rupees. Convert “10k” or “दस हज़ार” to 10000. Only an explicit zero or no deposit means 0. Omit ranges, conflicting amounts, bills, policy numbers, budgets and unknowns. |
| `ventilator` | Classification | Is specifically requested ventilator support available now? Omit when not requested. |
| `oxygen` | Classification | Is specifically requested oxygen support available now? Omit when not requested. |
| `blood` | Classification | Did the hospital confirm the requested blood support? A reported blood group is unverified and does not establish compatibility. |
| `estimated_cost` | Extraction, integer | Single explicit estimated treatment cost in whole INR, separate from the initial deposit. Omit conditional, ranged or conflicting amounts. Skip for government hospitals. |

The new fields and updated prompt are local definitions until rolled out to the provider. Existing records without them remain unknown. The server ignores deposit/cost outputs for a verified government branch and ignores resource outputs when that resource was not requested.

## Rehearsal checks

1. For the original Lakeview practice conversation, expect yes for intake, capability, ICU availability, plan and cashless. Expect 10000 for deposit. Both approval and the cashless deposit condition remain unknown.
2. Repeat with a Hindi case without insurance. No plan or cashless answer should appear. A full ICU with a possible opening this evening means no ICU bed now.
3. Decline the demo or answer for the wrong branch. Expect a single close and no positive classifications. Verify actual disconnection separately from chat.
4. Confirm the webhook delivers the call ID, bound session, bot ID and structured fields. Inspect a redacted sample before mapping a new format. SETU rejects unbound sessions and leaves unsupported output shapes unconfirmed. A successful telephone connection alone supplies no answers.
