# SETU

**Discover nearby hospitals. Let AI make the enquiries.**

SETU is a healthcare coordination prototype that brings hospital discovery, voice enquiries and comparison into one journey. It helps a person coordinating care understand their options near the patient, including when they are in another city.

**[Open SETU](https://setu-care-demo.netlify.app/)** · **[Development preview](https://browser-voice--setu-care-demo.netlify.app/)** · **[Figma](https://www.figma.com/design/kwqVbeg7gbp2n9GL6lJT52/Setu-website-direction?node-id=0-1)**

> This is a demonstration, not an emergency dispatch or admission service. Discovery does not verify beds, specialists, insurance eligibility or costs. Browser voice responses are not hospital confirmations. Use fictional patient information when testing.

## Design

SETU uses a warm, editorial visual identity rather than a conventional dashboard-first layout. Expressive headlines, intentional whitespace and original Figma illustrations give the product an optimistic, professional character.

| Element | Design choice |
| --- | --- |
| Primary colours | Aubergine `#38265C`, purple `#5A36A0`, lilac `#E8DEFF` |
| Supporting colours | Fresh green `#A6D865`, warm ivory `#FFFDF8`, mint `#E5F4D6` |
| Typography | Outfit Variable for display text; DM Sans Variable for interface copy |
| Layout | Full-width backgrounds, a shared content grid and responsive gutters |
| Illustration | SETU ribbon assets and 3D artwork with responsive WebP derivatives |
| Motion | Motion for interface interactions; GSAP/ScrollTrigger for selected storytelling |

The homepage network explains five steps: **care location → nearby hospitals → AI enquiries → comparison → WhatsApp sharing**. Icons, paths and click targets share a coordinate system so the interactive composition scales together. A compact green process strip provides an overview beneath it.

Desktop comparison uses a table. On tablet and phone screens, it becomes stacked hospital summaries with expandable answers, visible contacts and match indicators. Previous enquiries stay collapsed until opened. Account details and sign-out live in the header's profile menu.

Keyboard navigation, focus restoration, labelled controls, touch targets and reduced-motion preferences are part of the implementation. Heavy artwork is generated in responsive sizes, and optional interfaces load on demand.

## User journey

```mermaid
flowchart LR
    A[Location and care preferences] --> B[Hospital discovery]
    B --> C[Top two saved candidates]
    C --> D[Separate browser voice enquiries]
    D --> E[Structured response extraction]
    E --> F[Hospital comparison]
    F --> G[Manual WhatsApp summary]
    F --> H[Add a cached nearby hospital]
    H --> D
```

1. **Describe the need.** Capture the patient's location, who needs care, emergency context and optional name/age. Preferences include ward, support, blood group, coverage, hospital types, specialty and admission-deposit budget. Skipped, zero and unlimited budgets remain distinct.
2. **Discover hospitals.** Google-backed discovery resolves an Indian location, finds hospital candidates and calculates driving estimates. A lightweight insurance directory provides coverage evidence and a fallback when Maps is unavailable. Directory listings alone do not establish proximity or current acceptance.
3. **Prepare enquiries.** Guests can browse discovery results. For signed-in users, Find hospitals saves two nearby candidates and opens the first voice panel. Up to three additional candidates remain available from the same search within a 30-minute cache window.
4. **Run browser voice.** The user grants microphone permission and speaks as the hospital receptionist. ElevenLabs asks about the selected requirements in a separate session for each hospital. This uses real browser audio; it does not dial the hospital's phone number.
5. **Extract and compare.** Each completed conversation produces structured answers. The sequence waits for extraction before advancing. Missing, failed or ambiguous replies remain unconfirmed rather than becoming successful results.
6. **Share or expand.** Compare hospital contacts, locations, map links and matched criteria. Add another cached hospital to run its enquiry and update rankings. Share comparison opens a reviewable message followed by WhatsApp; the user chooses a recipient and sends it.

### Voice and ranking

The configured ElevenLabs agent uses Alisha's voice and supports English, Hindi, Bengali, Kannada and Tamil. Its prompt starts in English, follows the receiver's language and tracks unanswered questions across language switches. Optional patient name and age can be supplied only when asked, following branch confirmation.

Provider transcripts retain the spoken language. Structured comparison fields use canonical English answers and numeric INR values. Signed callbacks save results; bounded server-side reconciliation can recover reports that arrive late.

Ranking counts explicitly matched requested criteria. Unknown answers earn no points. An unavailable requested clinical requirement excludes a hospital from the best-match ranks. Ties share a rank, and pending additional enquiries do not erase existing completed ranks. These counts explain the responses; they are not a clinical recommendation.

## WhatsApp experiences

| Experience | Behaviour |
| --- | --- |
| **Homepage: Chat on WhatsApp** | A browser-local, fictional walkthrough in an iPhone-proportioned frame. No WhatsApp connection, hospital search or paid call is made. |
| **Comparison: Share comparison** | A natural-language summary generated from saved answers, opened as a WhatsApp draft. Sending is manual. Patient name, age and transcripts are excluded. |

The homepage mock mirrors the request form's options. Poll choices send on click; multi-select questions require confirmation. Text questions such as location, name, age and custom descriptions simulate typing directly into a read-only composer before Send. Optional text fields can be skipped.

It includes automatic playback, pause, one-message stepping, opt-in notification sounds and a conversation menu. Choices and sending remain interactive while paused. Its branding and verification badge are illustrative, with the fictional-data notice outside the phone.

## Technical architecture

| Layer | Implementation |
| --- | --- |
| Frontend | Next.js 16 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4, scoped CSS, shared design tokens, Lucide icons |
| Animation | Motion; selectively loaded GSAP/ScrollTrigger |
| Hosting | Next.js static export served by Netlify |
| Backend | Netlify Functions for discovery, saved enquiries, browser sessions and provider events |
| Authentication | Netlify Identity, including configured Google sign-in |
| Persistence | Netlify Database/PostgreSQL and committed SQL migrations |
| Discovery | Google Places API (New), Geocoding API, Routes API and a compressed insurance lookup |
| Voice | ElevenLabs React/JS SDKs, server-issued conversation tokens and signed result webhooks |
| Browser storage | Session storage for drafts/search cache; IndexedDB for the local Health Wallet |
| Testing | Playwright browser tests and Node backend tests with provider/database fixtures |

The static frontend calls serverless endpoints for privileged work. API credentials stay server-side. Account ownership is checked before saved enquiries, sessions and cached candidates can be used. The browser receives a conversation token rather than the ElevenLabs API key.

The Health Wallet stores demonstration documents and manually entered details in the current browser. It does not perform OCR or upload documents to the voice provider. Account profiles/preferences and saved enquiries use the database; the wallet itself is not an account-synchronised document store.

### Code map

| Area | Files |
| --- | --- |
| Homepage and design | `app/page.tsx`, `app/home.css`, `app/globals.css`, `components/Network.tsx` |
| Request form and options | `components/Request.tsx`, `lib/request-options.ts`, `lib/coverage.ts` |
| Discovery and cache | `app/search/discover/`, `lib/discovery/`, `lib/proximity-cache.ts` |
| Comparison and ranking | `app/enquiries/`, `lib/comparison.ts`, `lib/enquiry-sequence.ts` |
| Browser voice UI | `components/BrowserVoice.tsx`, `lib/browser-voice.ts` |
| Agent prompt and extraction schema | `lib/voice/elevenlabs/` |
| WhatsApp mock | `components/WhatsApp.tsx`, `components/WhatsAppDemo.tsx`, `components/whatsapp-demo.css` |
| Backend and migrations | `netlify/functions/`, `lib/coordination/`, `netlify/database/migrations/` |

The browser prompt is [lib/voice/elevenlabs/system-prompt.txt](lib/voice/elevenlabs/system-prompt.txt). The older [Exotel prompt](lib/voice/system-prompt.txt) belongs to a different integration; changing it does not update the browser agent. Coordinate hosted agent settings and repository snapshots when changing voice behaviour.

## Run locally

Use **Node.js 24** and npm. The repository declares Node 22 or newer; Netlify builds with Node 24.

```sh
git clone https://github.com/Medhaghosh12/setu.git
cd setu
npm ci
npm run dev
```

Open the address printed by the server, normally **http://127.0.0.1:3000**. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

For optional live discovery, copy [.env.example](.env.example) to `.env.local` and configure a server-side Google Maps key. Without it, local discovery uses the partial directory. Frontend work and the WhatsApp mock do not require paid-service credentials.

The local server handles discovery and simulation endpoints. Production Identity, saved enquiries and browser voice require the configured Netlify backend; copying environment variables alone does not reproduce that runtime locally. Browser tests substitute isolated fixtures for those services.

```sh
npm run check
npm run build
npm test
npm run test:backend
```

Build before running browser tests: they serve the static export on port 4174. Tests use installed Chrome on Windows; on other platforms, install Chromium with `npx playwright install chromium` if needed. Backend tests use disposable local database/provider fixtures, not real hospital calls.

## Deployment and configuration

`npm run build` generates artwork derivatives and exports pages to `out/`. Netlify must deploy that output **alongside the functions** defined in [netlify.toml](netlify.toml). Static hosting alone cannot provide the complete product flow.

Configure these server-side values for the intended deployment context:

| Purpose | Environment variables |
| --- | --- |
| Google discovery | `GOOGLE_MAPS_API_KEY` |
| ElevenLabs | `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`, `ELEVENLABS_WEBHOOK_SECRET` |
| Browser voice | `SETU_BROWSER_VOICE_ENABLED`, `SETU_BROWSER_VOICE_ALLOWED_ORIGINS`, `SETU_BROWSER_VOICE_DAILY_LIMIT` |
| Telephone switch | `SETU_LIVE_CALLS_ENABLED` — currently `false` |

Identity, database access and migrations must also be configured on the Netlify project. Keep allowed origins, callback signing secrets and database context consistent between the public site and previews. Never put credentials in client components or `NEXT_PUBLIC_*` variables. Local tooling, environment files, build output, recordings and transcripts are excluded by `.gitignore`.

See [HANDOFF.md](HANDOFF.md) for another-laptop setup and the established preview workflow. Preview updates are the default for UI review; production publication is a separate action.

## Current integration status

- **Public site:** deployed at [setu-care-demo.netlify.app](https://setu-care-demo.netlify.app/).
- **Browser voice:** production database, agent-access, token-issuance, extraction-configuration and callback checks passed. A full live microphone conversation is a separate end-to-end check and depends on ElevenLabs credits and browser permissions.
- **WhatsApp mock:** local and hardcoded; spends no messaging or voice credits.
- **Manual comparison sharing:** implemented through a WhatsApp redirect, not automated delivery.
- **Exotel telephone calling:** integration code remains in the repository, but calling is switched off.
- **Automated WhatsApp bot/delivery:** not connected; the current experiences are the local mock and manual sharing.

Older implementation notes describe earlier screens and permission controls. For the current experience, use this README, the code and the deployed application. More detailed references are [voice discovery flow](docs/voice-discovery-flow.md), [browser voice setup](docs/browser-voice-setup.md) and [WhatsApp integration notes](docs/whatsapp.md).
