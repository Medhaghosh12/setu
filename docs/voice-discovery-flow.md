# Signed-in discovery → voice → comparison

Preview: https://browser-voice--setu-care-demo.netlify.app/ · deploy `6b2a80ba980b74d8c025ca17`. The deployed cached-addition/ranking/call-window UI passed the isolated fictional-fixture browser check. Signed callback returned 200 and unsigned callback 401; the protected readiness diagnostic remained unavailable (404), so these checks do not certify a paid live voice session.

This follow-up supersedes the optional post-results practice handoff and name/age exclusion described in UI revision 07. The homepage, input forms, styling and unrelated product flows are unchanged. The privacy sentence now accurately describes name/age use in voice context.

## Flow

1. **Find hospitals** performs the existing proximity search. Guests continue to receive listings. Signed-in requests using the normal form automatically save the nearest two signed candidates and open the first conversation panel.
2. The user approves microphone processing and starts the first conversation. The panel shows hospital identity, phone and address; detailed case information is collapsible. Roleplay instructions are removed. A small browser-audio label makes clear that no telephone call is placed.
3. Each hospital gets a separate ElevenLabs session. Provider extraction must finish before the sequence automatically opens the next hospital. The first approval covers subsequent queued browser conversations; a browser may still require its own permission interaction. Failed, uncertain and processing sessions do not silently advance as successful conversations. Retry, next and close controls remain available.
4. After the last analysed session the panel closes to the comparison. The table includes the supplied hospital phone number, address and map. The spoken-language transcript remains native; structured comparison output uses the existing canonical English fields and numeric INR.
5. **+ Add hospital** shows up to three additional candidates from the same proximity search. A selected hospital is appended to the same saved enquiry and enters the voice flow. There is no new proximity search for this operation. Google listing details may be fetched for a newly selected hospital.

## Cache and ownership

The signed receipt contains the initial two listings plus at most three extra candidate IDs, positions and verified categories. The candidates expire after 30 minutes. The account-owned request stores this server-issued pool in its existing JSON data; it is stripped out of the voice preferences returned by history. Candidate promotion validates request ownership, pool membership and expiry, and uses existing unique constraints to make repeated additions idempotent. Arbitrary client-supplied hospitals cannot be promoted.

Public directory branch contact metadata is kept separately from voice preferences. Google names/addresses from discovery are cached in session storage for 30 minutes for the picker and call window. Google place IDs are persisted, and contact details are fetched through the existing server-side listing adapter. Patient search location is not added to the signed receipt or agent prompt. There is no new database service or migration; the existing maximum of five saved hospitals is retained.

## Prompt and ranking

The hosted Alisha agent was inspected using the ElevenLabs plugin and was not edited. Its existing checklist, single-question turns, natural clarification, patient-name/age exception, English opening, language switching, non-English interpretation and English extraction rules remain intact. The previously excluded optional patient name and age are restored to dynamic variables. They are never invented and the prompt permits disclosure only after branch confirmation and when specifically asked. Missing values remain `NONE`; age zero is preserved.

The comparison ranks completed responses by explicitly matched requested criteria. Unknowns earn no points; a known unavailable clinical requirement prevents a best-match rank. Best and second-best ranks appear in a compact summary and on hospital columns; ties share their rank. Existing ranks remain visible while another hospital is pending and update when its extraction completes. Ranking is an explanation of the supplied answers, not a clinical recommendation or a claim of hospital-verified availability.

## Validation

TypeScript, production build, 50 backend tests and 42 browser tests pass. Tests exercise automatic signed-in handoff, microphone denial, five-language normalisation, independent sessions, sequential completion gating, adding a third hospital without discovery, updated best/second-best ranks, ties, unknowns, failed/unfinished sessions, forged and expired candidates, cross-account rejection and repeated additions. Desktop/mobile screenshots are in ignored `.tools/expanded-*` files.

No paid live conversation or hospital telephone call was started for this change. Live audio still depends on the configured ElevenLabs account and available credits. Telephone calling and automatic messaging settings are unchanged.

## Mobile comparison

Published in preview deploy `6b2a8ad82a2511b95760bfd9`; the deployed responsive fixture check passed across the phone/tablet widths below and on return to desktop.

At 850 px and below, the comparison uses stacked hospital summaries rather than a horizontally scrolling table. Rank, match count, address, phone and map stay visible; native expandable sections show labelled responses and the existing conversation controls. The first hospital opens initially. Saved searches/account controls follow the comparison on small screens. The desktop table remains in place, and both layouts use the same render functions for hospital information, answer formatting and controls. Focus restoration handles a viewport change while a voice dialog is open.

The 15 relevant account, voice and expanded-comparison browser checks pass. The responsive test covers 320, 390, 768 and 850 px, plus a return to desktop. It verifies all hospital summaries fit without horizontal overflow, contact links, native response expansion, live ranking updates and desktop table restoration. No agent or backend behaviour changed for this presentation update.
