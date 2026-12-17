# SETU · Hospital discovery

A responsive Next.js demo for finding and comparing hospitals. The [Figma file](https://www.figma.com/design/kwqVbeg7gbp2n9GL6lJT52/Setu-website-direction?node-id=0-1) supplied the desktop designs and artwork. Mobile layouts and the intermediate emergency context screen were added for the prototype.

## Try the demo

1. Choose **Find emergency care**, enter `560103` and select who needs help.
2. Select an example context and optional bed type. Set any preferred deposit limit.
3. Pick an optional plan such as **Activ One** and a specialty, or continue without insurance.
4. Keep **Hospital discovery** selected. Open the listing details to review the data source and unsent questions. Select two facilities to compare.
5. Use **Help someone else** to try a remote search for Kolkata, West Bengal with Swasthya Sathi.
6. To preview fictional phone replies, explicitly select **Simulated enquiries** instead. Only this mode uses the sample Bengaluru and Kolkata hospitals.

The wallet supports fictional PDFs, JPGs and PNGs up to 5 MB, plus manual review and deletion. Example values are prefilled and are never extracted from the file. The demo sign-in code is `123456`. Guest use needs no authentication.

## Run locally

Use Node 24 and npm. This Windows workspace also has a project-local Node distribution under the ignored `.tools` directory. If Node is missing from PATH, start a PowerShell session in the repository and run the following line first.

```powershell
$env:Path = "$(Get-Location)\.tools\node;$env:Path"
```

- `npm ci` installs dependencies on a fresh checkout.
- `npm run dev` starts Next development with both functions running in process. Restart after changing function code or environment variables.
- `npm run check` checks TypeScript.
- `npm run discovery:test` and `npm run directory:test` check ranking, search adapters, error handling, API input and insurance data. Google responses are fixtures.
- `npm run build` generates responsive WebP copies of the Figma artwork and exports the pages to `out/`.
- `npm start` serves the export with both endpoints at http://127.0.0.1:4173.
- `npm test` tests the export after a build. Playwright uses installed Chrome on Windows and Chromium on other platforms. Set `BROWSER_CHANNEL` to override the browser channel. Install Chromium with `npx playwright install chromium` if required on other platforms.

## Deployment

Publish `out/` together with `netlify/functions/`. For a linked Netlify project, use `netlify deploy --no-build --dir out --functions netlify/functions` after building, or use the included `netlify.toml` for a Git-connected deployment. A static file server on its own cannot serve discovery or enquiry events. Directory search requires no database, provider keys or user login. Run via HTTP on localhost or HTTPS for geolocation and browser storage. Opening files directly from disk will not work.

## Boundaries and data

This is an academic demonstration. Do not enter real patient information. The **Call 112** shortcut is a real telephone link for emergencies. The simulated hospital call and directions buttons show demo dialogs. Google listings can link to external websites. No hospital, insurer or voice agent is contacted. The WhatsApp action can share the homepage link only.

- `lib/demo.ts` provides fictional facilities, simulated enquiry timelines and display helpers. Kolkata and West Bengal use a separate sample list. Other locations use the Bengaluru fixture. Times, distances and answers in this mode are illustrative.
- `netlify/functions/demo-events.mts` serves simulated snapshots using server time. Requests contain only a fictional scenario number and optional start and stop timestamps. `lib/updates.ts` checks each response. Missing, malformed, failed or timed-out updates pause the dashboard until the user retries. Cancellation freezes the last received snapshot.
- `lib/session.ts` saves one draft and the active simulated search in tab session storage. Reloading requests the current snapshot. Starting another search replaces the previous one.
- `lib/wallet.ts` persists sample cards in IndexedDB for this browser and origin. Anyone with the browser profile can see them. Deleting a card removes the local copy, and clearing site data resets the wallet.
- `components/Request.tsx` defaults to real discovery. Clinical inputs, the preferred deposit and unsent enquiry questions stay in the browser. Discovery requests send the location, recognised plan and ownership preference to SETU. No document or patient name is required.

## Discovery

`netlify/functions/discovery.mts` handles `/api/discovery`. GET reports whether Maps is configured. POST accepts `suggest` or `search`. Responses are marked private and no-store.

- With no key, the function searches the saved, partial [insurance directories](research/insurance/README.md) across all seven plans, including when coverage is skipped. It uses PIN, city or district and locality text. A district listing can be far away. No proximity, travel time or current opening status is inferred.
- To enable Google locally, copy `.env.example` to `.env.local` and set `GOOGLE_MAPS_API_KEY`. In Netlify, set the same variable for Functions and redeploy. Restrict the key to Places API (New), Geocoding API and Routes API, and configure quotas. Never expose it in client code. Live testing requires a configured key. Directory browser tests assume no key.
- With a key, suggestions and location queries go to Google. The server resolves the location in India, searches for operational hospital listings within 7.5 km and expands to 25 km if fewer than five candidates remain. The provider returns up to 20 places per search by popularity within the radius. SETU checks both the primary hospital category and the institution name to reduce false matches such as individual practices and departments. It checks up to 20 driving routes. The shortlist can miss less prominent or unusually named hospitals. Five-minute travel groups precede name-based category, plan and known ownership preferences. Missing estimates sort last. Unavailable provider searches offer a manual directory retry.
- Both paths use name-based filters for obviously specialised listings and show at most five candidates. These heuristics can miss facilities. Clinical needs shape the unsent questions in `lib/discovery/enquiry.ts`. They do not establish capability. A directory match is a lead for verification. A different legal operator suffix requires matching the trading name, PIN and numbered street. Without a listed PIN, a match requires the normalized name and address evidence in the same area and state. Bed availability, acceptance, price and eligibility remain unknown.
- The simulation endpoint stays separate. Never use a directory or Maps phone number to place a demo call. Future outbound integrations must use a server-configured, approved demo recipient.

## Design and animation

The landing page uses fluid gutters and the Figma illustration files. Motion animates the SVG network, response values and document previews. The network is explanatory and runs once per visit or replay. The caregiver timeline loads GSAP and ScrollTrigger near the viewport. Reduced motion keeps the page static.

The design includes no mobile frames. The implementation uses stacked small-screen forms and a two-column comparison with row headings across both columns. It adds selection checkboxes, a sample coverage shortcut, and emergency access on search screens.
