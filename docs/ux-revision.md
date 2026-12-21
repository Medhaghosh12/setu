# SETU UX revision — local implementation

Language expansion was explicitly excluded by the user. Existing English/Hindi voice choices remain available. This revision does not deploy, contact hospitals, send messages, or change production data.

## Implemented

- Shared header, hero, five interactive onboarding steps, neutral remote-care story, explicitly illustrative response example, assistance area and compact footer.
- One persistent Ask SETU panel with guided actions, editable browser speech input, read-aloud, close and minimise. The panel currently provides bounded product guidance; it does not claim to be a connected general-purpose AI service.
- Seven surviving FAQs. `ux-faq-baseline.json` records all eight originals from the previous committed source. Regression tests verify all five unaffected pairs and their order, the two replacements, and removal of only the named FAQ. Replacement wording reflects currently available services rather than promising unsupported WhatsApp/account document storage.
- Guest three-step form with explicit patient selection, editable location, multiple emergencies, optional ward, independent support requirements, conditional blood group, searchable coverage groups, additional specialists, strict hospital categories and optional deposit cards.
- Government-only requests exclude private and unknown-category facilities before counting/ranking. Explicit private consent preserves government selection. Wider searches preserve categories. Unknown ownership is described as unverified, never guessed from a hospital name.
- Five initial results, in-place expansion, comparison for two or more branches, actual route estimates where available, branch-specific phone/map/review actions and missing-data fallbacks. Live discovery remains bounded by provider result limits; “all” means all returned eligible matches, not all hospitals in India.
- Profile preference additions preserve legacy records and keep update language independent. Wallet starts empty, supports manual editable fields and PDF/JPG/PNG up to 5 MB, and stores documents locally in IndexedDB.
- New request fields reach saved enquiries and the local voice case. Trusted branch category is stored through an additive migration. Structured answer normalisation handles requested oxygen, ventilator, blood and separate estimated treatment costs. Government costs are discarded. Zero, unlimited and skipped deposit remain distinct.
- Privacy, terms, contact form and persisted accessibility settings. Contact submission reports that it has not been sent when no delivery service exists.

## Services and rollout still required

- Deploy only after review. Apply `20261221150000_hospital_category.sql` before updated functions serve requests. Existing rows retain a null category.
- Roll out the revised local prompt and structured-output definitions to the remote Exotel/ElevenLabs agents. This task deliberately does not mutate those external agents. Existing production prompts will not gain new behaviour merely from these local file changes.
- Exact patient address is used for discovery/directions but remains excluded from saved voice cases under the existing privacy contract. Deposit preference is stored and available to the UI; it is not read to the receptionist as a negotiating amount. Changing either policy needs a deliberate product/privacy decision.
- OCR, a general-purpose contextual AI chat service, automatic WhatsApp/email delivery and contact-form delivery are not connected by this revision. Their UI fallbacks remain explicit; no requests are marked sent or delivered.
- Operator contact/deletion details and approved legal terms remain owner-provided content. The pages describe current operation rather than inventing an operator identity or legal promises.
- Native speech recognition/read-aloud depend on browser support, permission and installed voices. Manual text entry always remains available. No new locale or translation provider was added.

## Verification

Use `npm run check`, `npm run build`, `npm run test:backend` and `npm test`. There is no lint script in this repository. Backend tests use a temporary local PostgreSQL instance and fake external transports; browser tests use fixtures/local directory data, never actual calls or messages.

Playwright MCP inspection covers desktop, tablet and mobile widths. Focused regressions cover FAQ preservation, conditional state/Back, government/private consent, eighteen-result expansion, branch action URLs, support extraction, government cost exclusion and the three deposit states. Existing authentication, wallet, profile, browser voice, roleplay and reduced-motion tests remain in the suite.

Google ratings, counts and review links use the [Places API resource fields](https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places#GoogleMapsLinks); absent values are omitted. Ratings do not imply clinical suitability or availability.
