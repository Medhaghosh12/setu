# SETU UI revision 07

Preview target: https://browser-voice--setu-care-demo.netlify.app/

Published preview deploy: `6b2a129d4ea2430136dc22b6`. The deployed homepage returned HTTP 200 and was visually inspected at 1,348, 768 and 390 px; the searchable insurance form also rendered. Signed callback returned 200, unsigned callback 401. The protected readiness diagnostic returned 404, so callback checks do not establish live voice readiness. A fresh mobile visit confirmed the hero artwork renders after loading.

The user authorised this preview despite the pasted brief’s final no-publish line. This revision does not modify the hosted ElevenLabs agent, production settings, or the Exotel/WhatsApp delivery configuration.

## Files and design

The main changes are in `app/page.tsx`, `app/home.css`, `app/globals.css`, `app/journey.css`, `components/Site.tsx`, `components/Network.tsx`, `components/Request.tsx`, `components/CoveragePicker.tsx`, `components/AskSetu.tsx`, `components/BrowserVoice.tsx`, and the discovery, enquiries, profiles, wallet, contact and policy routes. The existing artwork, logo, Outfit headings and DM Sans body font remain in use.

Desktop content is capped at 1,200 px with full-width coloured backgrounds. Header height is 72 px, mobile 64 px. Main hero is 64/70.4 px at 1,348 px and two lines, without a hard line break; mobile is 38/44 px. Interior headings are 40/48 px maximum; main section headings 36/44 px, mobile 26/34 px. Form questions are 18/26 px and body copy 16/24 px. Choice grids use two columns with one native indicator per choice and no selected-font-weight change. Primary controls are at least 48 px high.

The five tour steps retain individual buttons and accessible names in this order:

1. Where is care needed?
2. Find nearby hospitals
3. What to ask the hospital
4. Compare hospitals
5. Share SETU on WhatsApp

Keyboard, touch, outside dismissal, Escape, focus restoration and replay have browser tests. Tour copy describes directory search, questions and homepage sharing rather than claiming automated hospital calls or WhatsApp delivery.

All seven FAQ topics remain in order. `ui-revision-07-faq.json` records the new approved copy; `ux-faq-baseline.json` remains unchanged as the historical baseline. Stable FAQ IDs are `faq-emergency-services`, `faq-maps`, `faq-bed-reservation`, `faq-coverage`, `faq-remote-care`, `faq-account`, and `faq-unanswered`.

## Interaction and channel wiring

The care form retains session drafts and account-selected profiles. Location precedes collapsed optional patient details. “Not sure” excludes other emergency choices; additional support choices remain independent. Blood group appears after the whole support grid. Optional single choices can be deselected. The searchable insurance combobox keeps canonical directory plan names, while custom scheme/provider names and their category are stored separately. Government-only searches clear and omit the deposit preference. Zero, unlimited and skipped budgets remain distinct.

Discovery shows useful results first, five initially with expansion to the full eligible list. Hospital-type filters travel through the existing API’s `preference` contract. Selection survives expansion and refresh. Guest comparison shows available directory facts with one no-contact explanation, rather than repeated unknown availability rows. Details prepare questions for every selected emergency and requested resource. Map links identify the patient origin and hospital branch; call links use only supplied listing numbers.

Saving and reviewing voice practice is a separate action after results. It prepares two cases using the existing receipt, ownership and server-side session protections. The voice panel reviews the case, offers text questions and requires explicit practice consent before microphone access. It handles permission, connection, listening, speaking, mute, end, retry and provider-failure states. Leaving the panel calls SDK cleanup. Live transcript speaker labels are SETU/You, and transcript text is excluded from website translation. Client transcripts never count as verified structured answers. Provider webhooks/reconciliation remain authoritative.

Patient name and age remain optional saved-enquiry fields, but `browserCase` excludes both from voice practice. The privacy page and tests reflect this rule. No clinical availability or real-hospital reply count is created from a practice result. The saved-comparison page no longer opens the fixed sample WhatsApp update as though it were sharing those results.

Ask SETU is one shared panel with six shortcuts. Bed, speciality and insurance shortcuts carry their choices into the search draft. Minimise preserves the in-page conversation. Wallet return routes preserve the originating search or chat route without automatically attaching a saved card. Ask SETU remains bounded product guidance, not a clinical or general-purpose AI chat service.

Health Wallet starts with blank fields and requires fictional-data confirmation before document controls appear. It stores files and manually entered details in browser IndexedDB, not the account database. It accepts non-empty PDF/JPG/PNG files up to 5 MB, supports preview/replace/remove/edit/delete and masks card numbers on the wallet overview. It does not claim OCR or cross-device synchronisation.

## Language availability and limits

`lib/languages.ts` contains English plus all 22 scheduled Indian languages, with native names, aliases and RTL direction for Urdu, Kashmiri and Sindhi. The shared picker provides seven initial choices, More and search. Website, speech and update preferences are separate.

Website translation uses the browser’s on-device Translator API when available. Each language is enabled only when that browser reports support; unsupported browsers retain English and disabled language choices. Downloads require user interaction. A downloaded preference is restored across refresh; unavailable/download-required preferences receive an explanation. Translation covers rendered text and accessible labels, not input values, links, IDs or transcripts. No translation subscription or secret is added. Translation quality and every language/browser combination have **not** been independently validated; native review is needed for care terminology. This is not a claim of universal 23-language website support on every device.

Browser voice retains the existing five configured conversation languages: English, Hindi, Bengali, Kannada and Tamil. The hosted agent is unchanged. Input dictation uses browser speech recognition with an independent language preference; actual availability depends on the browser/provider and errors offer typed input. Read-aloud uses installed browser voices. Update-language preferences support the full catalogue, but automatic email/WhatsApp delivery is still disconnected and explicitly described as preference-only.

## Route and state inventory

| Route                                                                            | Reviewed states and purpose                                                                                                                          |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                              | Hero, five tour nodes, story, actions, educational reply, seven FAQs, homepage-only WhatsApp share                                                   |
| `/emergency/`                                                                    | Guest/signed-in, empty location, profile, optional identity, manual/GPS location, validation                                                         |
| `/emergency/context/`                                                            | Multiple emergencies, Not sure, Other text, more choices, bed, independent support, conditional blood                                                |
| `/emergency/preferences/`                                                        | Searchable insurance/custom plan, wallet return, types, speciality, deposit, government-only                                                         |
| `/caregiver/`                                                                    | Same groups using the patient’s remote location, without city shortcuts                                                                              |
| `/search/discover/`                                                              | Loading, provider failure, directory fallback, empty, missing routes, unknown type, farther matches, five/all results, detail and comparison dialogs |
| `/enquiries/`                                                                    | Guest sign-in, saved history, favourites, provider readiness, two-case practice review, voice failures and analysed practice comparison              |
| `/profiles/`                                                                     | Sign-in/error/empty/list, add/edit/remove, revision conflicts, saved update preferences                                                              |
| `/wallet/`                                                                       | Empty/list/storage failure, masked values, delete confirmation, profile links                                                                        |
| `/wallet/upload/`                                                                | Practice confirmation, empty manual entry, file errors/preview/replacement/removal, existing document, search/chat return                            |
| `/sign-in/`                                                                      | Email, Google, recovery, invite/password setup, signup open/closed/unavailable, guest continuation                                                   |
| `/contact/`                                                                      | Clear unavailable-submission state, disabled Send message                                                                                            |
| `/privacy/`, `/terms/`                                                           | Current data/provider facts, readable measure                                                                                                        |
| `/rehearsal/`                                                                    | Existing explicitly labelled scripted fixtures, including offline WhatsApp tests                                                                     |
| `/search/progress/`, `/search/results/`, `/search/compare/`, `/search/hospital/` | Legacy labelled fixture routes retained for compatibility and regression tests; normal discovery does not route into them                            |
| 404                                                                              | Static export fallback                                                                                                                               |

## Revision checklist

| Item                 | Implementation and verification                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| 01 Header            | Shared navigation, early collapse, aligned centres, one care-flow 112 link                                 |
| 02 Hero              | Balanced two lines, exact CTA/subtitle, guest line and truthful share                                      |
| 03 Languages         | Shared catalogue and real conditional translation; browser/provider coverage limits above                  |
| 04 Tour              | All five steps exercised with keyboard/touch and dismissal                                                 |
| 05 Story             | Four revised steps and locked caption retained                                                             |
| 06 Questions/actions | Three family questions and three action paths                                                              |
| 07 Trust/example     | Flat Example reply marker, no fabricated timestamp/contact or government deposit                           |
| 08 Assistant/FAQ     | Shared panel, shortcut intent, seven preserved topics                                                      |
| 09 Utility pages     | Compact footer, policy measure, persistent accessibility controls, unavailable contact submission          |
| 10 Location          | No preselection, patient location before optional identity                                                 |
| 11 Care needs        | Exclusive Not sure, more/Other, independent resources, stable blood expansion                              |
| 12 Preferences       | One combobox, category plus actual custom name, types, speciality hints, clearable budgets                 |
| 13 Results           | Five/all, travel/directory facts, failure/empty states, branch links and selection persistence             |
| 14 Caregiver         | Shared groups and patient-location semantics                                                               |
| 15 Account           | Existing identity flows retained; truthful saved/update preferences                                        |
| 16 Wallet            | Fictional confirmation, empty fields, local/manual storage, file validation and lifecycle                  |
| 17 Practice          | Explicit review/consent, text fallback, startup failures, transcript and cleanup                           |
| C1 Data integrity    | No fabricated hospital answers, alerts, counts or real sharing from practice                               |
| C2 Privacy           | Identity excluded from browser case; wallet remains local; provider audio requires consent                 |
| C3 Voice context     | Existing placeholder contract retained, new coverage category/provider mapping, separate hospital sessions |
| C4 Integration truth | Telephone/automatic messaging remain off; hosted agent unchanged                                           |

## Validation and remaining external checks

Production static export, TypeScript checks, all 48 backend tests and all 41 browser tests pass. Backend tests cover discovery, ownership, signatures, session leases, extraction, uncertainty, custom plan context, deposit semantics and identity exclusion. Browser tests cover identity fixtures, profiles, guest discovery/fallbacks, category consent, comparison, wallet lifecycle, tour accessibility, draft persistence, language/RTL fixtures, microphone-denial handling and offline message fixtures. These tests make no live calls or messages.

Viewport coverage: 320, 390, 768, 1,024, 1,348 and 1,440 px, with additional older-test widths. The 674 px reflow test represents the available CSS width at 200% browser zoom on a 1,348 px display; it is not a separate OS/browser zoom certification. Main pages have no document-level horizontal overflow at the tested widths. Screenshots in ignored `.tools/ui07-*` show desktop/mobile home, forms and blood expansion. Header centres align at y=36 px on desktop. At 1,348 px, form control measurements are approximately y=254 px for the first location choice border, y=232 px for the first context input, and y=256 px for the insurance input. Support-grid label positions, widths and height are unchanged when blood group expands (document coordinates, tolerance 1 px).

Live ElevenLabs audio, real Google/Netlify authentication, every native speech provider/language, actual browser zoom on all platforms, and real telephone/WhatsApp delivery are not certified by these local fixtures. No paid provider test was performed for this UI revision. No migration or new database service is required: added settings use existing JSON storage.
