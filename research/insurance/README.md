# Insurance directories for discovery

The saved copy of `SETU_Hospital_Directory_Partial.csv` has 33,938 plan and facility records. The plan field comes from **Plan to check**. The directory is an evidence source. A directory entry alone cannot establish a patient's eligibility, hospital acceptance, cashless approval or emergency capabilities.

## Saved files

- [facilities.csv](facilities.csv) holds the plan, match key, name, state, area, PIN, address, ownership, source ID, source reference and service notes. Treat IDs and PINs as strings. The original trimmed archive with unverified contact numbers stays local in `directory.csv`. Never use those numbers to place demo calls.
- [sources.json](sources.json) holds the repeated directory name, original date string, eligibility flag and source URL once per source. Join it using the CSV's `source` field.
- [The manifest](../../data/insurance/manifest.json) lists compressed server files, record counts, and provenance for every plan. The server files omit phone numbers. The CSV, manifest and data files stay outside the public export.

## Coverage

| Plan | Supplied rows | Searchable entries after reconciliation |
| --- | ---: | ---: |
| Activ One | 10,974 | 10,974 |
| Ayushman Bharat PM-JAY | 1,304 | 1,631 |
| Care Supreme | 4,206 | 4,206 |
| CGHS | 194 | 194 |
| Optima Secure | 12,278 | 12,278 |
| ReAssure 2.0 / 3.0 | 3,578 | 3,578 |
| Swasthya Sathi | 1,404 | 2,880 |
| **Total** | **33,938** | **35,741** |

Counts describe plan entries. A hospital may appear under multiple plans. This is partial coverage.

- The imported PM-JAY records cover Haryana. The lookup also includes the existing NHA snapshots for Bengaluru Urban (323) and a Kolkata PIN 700107 sample (4).
- The 1,404 undated Swasthya Sathi records were checked against West Bengal's official snapshots by hospital code. 1,305 link to active records, 93 link to inactive records and 6 have no official match. The official name, address and status take precedence. Only the 2,880 officially listed active entries appear as candidates. All 206 inactive codes and the six review entries stay out of candidate results.
- Eleven CGHS entries have no state. No missing state, address, PIN or coordinates were inferred. The combined ReAssure label is retained as supplied.

## Using the lookup

Run from the repository root under Node 24.

```sh
npm run directory:lookup -- --plan "Activ One" --pin 560103
npm run directory:lookup -- --plan "PM-JAY" --state Karnataka --area Bangalore
npm run directory:test
npm run directory:build
```

The CLI previews up to 15 entries. For a refreshed input file, run `npm run directory:build -- "path/to/file.csv"`. This replaces the trimmed archive and rebuilds the plan files. Running the build without an input path uses the saved archive. Review changed counts and sources when refreshing.

Call `lookupInsurance({plan, pin, state, area, name})` from [the server module](../../lib/discovery/insurance.mts). Provide a PIN, a state and area pair, or a plan-specific `sourceId` or `matchKey`. The optional name filter is exact after normalization. Bangalore and Bengaluru Urban map to the same search area. Bengaluru Rural remains separate. If both local area and PIN are present, records with no listed PIN may appear as area candidates. Check the physical address and branch before associating a candidate with a discovered place.

Google discovery loads the selected plan on demand. Directory-only searches index the union of listed entries across all plans in memory. Netlify bundles `data/insurance/*.json.gz` with the discovery function. Keep general hospital discovery available for all results including skipped, unknown or unavailable lookups. No result should trigger a phone call or confirm coverage.
