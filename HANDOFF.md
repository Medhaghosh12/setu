# SETU: UI development handoff

Updated 22 December 2026. This document is for continuing the existing project on another laptop, mainly to improve the UI. It is sufficient to start a fresh Codex chat; the original local chat does not need to be available.

## 1. Clone and start

Install Git, Node.js **24**, VS Code and the Codex extension. Sign into Codex. GitHub access is needed to push; cloning may also require authentication depending on repository visibility.

Windows PowerShell:

```powershell
git clone https://github.com/Medhaghosh12/setu.git
cd setu
git switch -c ui/design-polish
npm.cmd ci
npm.cmd run dev
```

Open this folder in VS Code. The development server normally runs at **http://localhost:3000**; use the address printed in the terminal. On macOS/Linux, use `npm` instead of `npm.cmd`.

No database setup, Netlify login, API key or ElevenLabs login is required for ordinary UI work. Without a Google Maps server key, local discovery can use the included directory. Real Identity authentication and browser voice must be tested on the hosted preview; local browser tests use fixtures instead.

If port 3000 is occupied, stop the old server or use:

```powershell
npm.cmd run dev -- --port 3001
```

Do not expect `.tools`, `.env.local`, `.netlify` or the old laptop's installed dependencies to arrive through Git. They are deliberately ignored. `npm ci` restores project dependencies.

## 2. Paste this into the new Codex chat

> Continue the existing SETU project in this checkout. Read AGENTS.md and HANDOFF.md first. My main task is UI refinement. Inspect the current UI and relevant source before changing anything; keep the working discovery, Identity, saved enquiries and ElevenLabs integration intact. Follow the existing Figma and SETU brand, including full-width responsive layouts, lilac/aubergine/green/ivory colours, existing illustrations, Outfit headings and DM Sans body text. Use existing Motion/GSAP selectively and respect reduced motion. Do not replace real service results with fabricated success states. Do not create another Netlify site, database, authentication system or voice agent. Run appropriate checks and inspect desktop/mobile layouts in a real browser. Work on the UI branch and report the files changed and verification performed. Do not deploy over the shared browser-voice preview until we have coordinated that update.

The last sentence protects a shared demo URL from being replaced by two people at once; the owner can explicitly request a deployment whenever ready.

## 3. Read before coding

1. `AGENTS.md` — mandatory project instructions. This Next.js version has changed APIs. Read relevant installed guides in `node_modules/next/dist/docs/` before editing code; static export guidance is at `app/guides/static-exports.md` inside that directory.
2. This handoff — current product flow and operational status.
3. `docs/browser-voice-setup.md` — integration and privacy contracts.
4. `docs/multilingual-enquiry-regression.md` — known voice issue, correction and incomplete provider verification.
5. `docs/ux-revision.md` and `README.md` — background. Some rollout notes predate later changes; use this handoff for the current status and inspect source for exact behaviour.

## 4. Product and current status

**Patient details/location → emergency and preferences → real hospital discovery → nearest two hospital enquiries → separate browser voice conversations → saved comparison.**

- Discovery uses Google Maps server-side when configured, with a local insurance directory as supporting evidence/fallback. The shortlist is ranked by driving distance, with travel time also displayed. A directory listing does not establish current insurance acceptance or bed availability.
- Guests can search and compare listings. Signed-in users can save enquiries and run browser roleplay for their own cases. Do not reintroduce presenter-only browser access. Telephone calling has separate permissions.
- Each hospital gets an independent ElevenLabs session. The presenter plays its receptionist. The agent speaks and listens, the panel shows a live transcript, and verified provider extraction populates comparison fields. Opening the panel alone must not start a paid session.
- The default voice is **Alisha**, with an English opening and switching to English, Hindi, Bengali, Kannada or Tamil based on the receiver. The updated prompt keeps pending questions across language changes and asks one naturally rephrased clarification for an unclear answer.
- The old multilingual behaviour was reproduced: premature `end_call` skipped selected requirements. Corrected rules are published, but the corrected provider regression/live voice retest was blocked by insufficient ElevenLabs credits. Do not claim that retest passed.
- Recent zero-duration provider failures reported `call_initialization_error` / code `3000`, agent unavailable. The owner confirmed a low ElevenLabs balance. Startup failures now appear as failures, not completed enquiries. Replenishing Netlify credits does not replenish ElevenLabs.
- SETU's browser daily cap is disabled (`SETU_BROWSER_VOICE_DAILY_LIMIT=0`); the hosted agent's daily limit is `-1`. Authentication, ownership checks, a single active session per account, provider concurrency and the three-minute conversation duration still apply.
- Valid hospital names may contain `|`, `:` or long branch descriptions. Browser preparation now accepts these separately from legacy Exotel name restrictions. The reported Fortis Yeshwanthpur listing is a regression fixture.
- Saved comparison includes available hospital phone/map links and counts of explicitly confirmed requested criteria. Unknowns earn no points. Ties, unfinished comparisons and a leading case with a required care item unavailable do not receive a preference badge. This is not a clinical recommendation.
- Optional patient name and age are saved with the enquiry. The agent only supplies them if asked, after hospital identity is confirmed. Use fictional patient data during development.
- Google/email authentication uses **Netlify Identity**. Google sign-in was checked and the owner confirmed it works. Do not implement a separate OAuth system.
- Existing Exotel code remains present, but telephone calling is off on the browser preview. Do not enable real calls while doing UI work.
- WhatsApp is currently a manual draft/demo, not automatic delivery. The health wallet uses local IndexedDB for documents and manual fields; it is not OCR or a shared cloud document vault. Ask SETU currently provides bounded product guidance, not unrestricted LLM chat.

## 5. Design direction

Figma: https://www.figma.com/design/kwqVbeg7gbp2n9GL6lJT52/Setu-website-direction?node-id=0-1

Use the existing artwork in `public/art/`, the Google logo asset and the licensed fonts already installed. Obtain fresh Figma access only if needed; do not fabricate a new brand direction.

Key tokens live in `app/globals.css`:

| Token | Value / use |
| --- | --- |
| `--color-deep` | `#38265c`, aubergine |
| `--color-purple` | `#5a36a0`, primary actions |
| `--color-cream` | `#fffdf8`, warm ivory |
| `--color-lavender` / `--color-lilac` | `#f4efff` / `#e8deff` |
| `--color-green` / `--color-mint` | `#a6d865` / `#e5f4d6` |
| Headings | Outfit Variable |
| Body | DM Sans Variable |

Keep the page expansive rather than squeezed into a narrow central column. Aim for warm, professional, editorial layouts and meaningful whitespace. Avoid generic SaaS cards, decorative gradients and excessive glass effects. Preserve the interactive hospital network and purposeful motion. Motion is the primary interface animation library; GSAP is already available for selective storytelling. Do not add another animation library without a concrete need.

Check keyboard use, visible focus, contrast, touch targets, form labels and `prefers-reduced-motion`. Avoid page-wide horizontal overflow. Comparison tables may scroll within their own labelled region; keep hospital columns wide enough for readable controls.

## 6. Where UI code lives

| Area | Main files |
| --- | --- |
| Shared layout, navigation, footer | `app/layout.tsx`, `components/Site.tsx`, `app/globals.css` |
| Homepage and network | `app/page.tsx`, `app/home.css`, `components/Network.tsx`, `components/HomeMotion.tsx` |
| Request forms | `components/Request.tsx`, `app/journey.css`, `components/ChoiceGroup.tsx`, `components/CoveragePicker.tsx`, `components/SpecialtyPicker.tsx`, `components/LocationField.tsx` |
| Discovery | `app/search/discover/page.tsx`, its `discovery.css`, `app/results.css` |
| Saved comparison | `app/enquiries/page.tsx`, `app/enquiries/enquiries.css`, `lib/comparison.ts` |
| Browser voice panel | `components/BrowserVoice.tsx`, `components/browser-voice.css`, `lib/voice-connection.ts` |
| Sign in | `app/sign-in/page.tsx`, `app/sign-in/account.css`, `components/Identity.tsx` |
| Profiles and wallet | `app/profiles/`, `app/wallet/` |
| Product guidance/accessibility | `components/AskSetu.tsx`, `components/Accessibility.tsx` |
| Privacy, terms, contact | `app/privacy/`, `app/terms/`, `app/contact/` |

Preserve form state when going Back, the single grouped insurance dropdown, independent support selections and conditional blood group. Keep zero deposit, skipped budget and unlimited budget distinct. Hospital-type filters must not silently add private hospitals. Preserve Google attribution and missing-data states.

Styling changes should not rewrite `lib/coordination/`, `netlify/functions/`, database migrations or the voice extraction schema. If a UI change requires a new data contract, identify that explicitly and test both sides. Never write secrets into client components or `NEXT_PUBLIC_*` variables.

## 7. Verify changes

For a UI change:

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd test
```

The browser tests use the built `out/` export and a fixture server on port 4174. Build first. Windows tests use installed Google Chrome by default. On macOS/Linux, install the Playwright Chromium browser with `npx playwright install chromium` if necessary. There is no lint script.

For changes affecting validation, discovery, saving, extraction or scoring:

```powershell
npm.cmd run test:backend
```

Backend tests provision a disposable local PostgreSQL instance through the existing test library; do not create another hosted database. These tests use fake provider transports and do not need paid calls.

Use Playwright MCP, the browser tool or Playwright itself to inspect actual rendered pages at desktop, tablet and mobile widths. Review screenshots and interact with the controls; a successful build is not visual QA. Preserve existing tests and update selectors when intentionally changing a control type.

Do not start repeated paid voice conversations to test CSS. Use fixtures for layout; coordinate a short live voice test with the owner after ElevenLabs credits are available.

## 8. Accounts, hosting and secrets

| Service | Existing resource / access |
| --- | --- |
| GitHub | `https://github.com/Medhaghosh12/setu` — authenticate separately for pushes |
| Shared full-flow preview | `https://browser-voice--setu-care-demo.netlify.app/` |
| Netlify project | `setu-care-demo` |
| Netlify site ID | `41c9479d-f77f-4833-979a-c70cdaed985f` |
| Database | Existing Netlify Database and committed SQL migrations; no fresh setup needed |
| Identity | Existing Netlify Identity; dashboard manages provider/registration settings |
| ElevenLabs agent | `agent_3801maabwddwfs5bb311p544yk6t`; current configuration snapshot identifiers are in `lib/voice/elevenlabs/agent.json` |
| Figma / ElevenLabs / Netlify MCP | Verify availability in the new Codex environment; reconnect if required |

Runtime keys already live in Netlify. `.env.example` lists variable names and has no secrets. UI-only work does not require copying them locally. The database is not stored in Git and is not moved by cloning the repository.

The old laptop's `.tools/elevenlabs-webhook.dpapi` is encrypted for that Windows user/machine and cannot simply be copied to another laptop. For deployment, obtain the existing ElevenLabs webhook signing secret through a secure channel, or coordinate rotating it in ElevenLabs and Netlify together. Do not paste secrets into Codex chat, commit them, or copy the entire `.codex` directory as a setup shortcut.

## 9. Deploy only when coordinating an update

Normal UI work ends with a reviewed branch/commit. Another person may be presenting on the shared preview, so coordinate before replacing it. Do not run `netlify deploy --prod` for a UI preview update.

To configure a new laptop for the existing preview, install the CLI into the ignored location expected by the deployment helper:

```powershell
npm.cmd install --prefix .tools/netlify netlify-cli
node .tools/netlify/node_modules/netlify-cli/bin/run.js login
node .tools/netlify/node_modules/netlify-cli/bin/run.js link --id 41c9479d-f77f-4833-979a-c70cdaed985f
```

After securely obtaining the existing signing secret, run the helper. This PowerShell prompt avoids typing the value into shell history:

```powershell
$setuWebhookSecret = Read-Host "Existing ElevenLabs webhook signing secret" -AsSecureString
$env:ELEVENLABS_WEBHOOK_SECRET = [System.Net.NetworkCredential]::new("", $setuWebhookSecret).Password
try {
    npm.cmd run deploy:browser-preview
} finally {
    Remove-Item Env:ELEVENLABS_WEBHOOK_SECRET -ErrorAction SilentlyContinue
    Remove-Variable setuWebhookSecret -ErrorAction SilentlyContinue
}
```

The helper targets the existing `browser-voice` alias, carries its voice flags and signing secret, keeps telephone calls off, disables the unnecessary Next.js server-runtime plugin for this static export and applies the existing migration workflow. Use it instead of a generic deploy command that might omit those settings. Never manually edit an applied SQL migration or run hosted DDL as part of UI work.

A successful upload alone does not prove voice works. Verify the public pages, Identity, signed callbacks and browser availability. The protected readiness diagnostic has sometimes returned 404 due to stale diagnostic authorization; this is inconclusive, not proof that either voice or its database is healthy. Signed callback 200 / unsigned callback 401 checks establish callback handling only, not live audio.

For an isolated full-flow preview, coordinate a new alias with the owner: allowed origins, database branch and the ElevenLabs result webhook must remain consistent. Do not assume changing an alias alone gives a working voice environment.

## 10. Finish a UI task

1. Inspect the diff and confirm only intended files changed.
2. Run the checks appropriate to the changed behaviour and review responsive screenshots.
3. Keep dependencies, `.tools`, build output, environment files and any patient/test recordings out of Git.
4. Commit on the UI branch and push it with `git push -u origin ui/design-polish`, then open a PR or hand the commit to the owner.
5. Report what changed, what was tested, the preview URL if deployed and any remaining limitations. Do not claim successful real voice/WhatsApp delivery based on an animation or mock response.
