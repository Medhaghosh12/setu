# PM-JAY facilities in Bengaluru Urban

The [National Health Authority directory](https://hem.nha.gov.in/search) was checked on 17 December 2026 using By District → Karnataka → Bengaluru Urban. Bengaluru Rural is a separate district and is outside this pilot.

| Directory view | Pages | Rows | Distinct facility IDs |
| --- | ---: | ---: | ---: |
| Government | 26 | 252 | 252 |
| Private | 8 | 75 | 71 |
| Total | 34 | 327 | 323 |

The file `facilities.csv` contains one row per NHA facility ID. The source_rows column identifies the original row numbers within each ownership view. Three private IDs occurred more than once, at rows 39/70/73, 71/75 and 72/74. For each repeated ID the name, address, ownership and facility type matched. The CSV preserves directory spellings and omits phone numbers and truncated specialty lists.

The snapshot represents the directory filter on the retrieval date. It includes primary health centres and facilities with limited services. It does not establish emergency capabilities, current scheme participation for a given procedure, cashless approval, bed availability or eligibility. Verify the physical branch before matching. An absent match leaves coverage unknown. Refresh and check for changes in status before using this for discovery.

SETU uses these records in the server-side insurance lookup. The raw CSV stays outside the public web export.
