# Swasthya Sathi hospital directory

Research snapshot retrieved on 16 December 2026. The source did not specify a common effective date. Keep these files separate from patient data and the public site.

## What was collected

The [active directory](https://helpline.swasthyasathi.gov.in/ssHospitalDdetails.aspx) and [inactive directory](https://helpline.swasthyasathi.gov.in/InActiveHospitalDetails.aspx) were opened in the browser. Both were submitted with West Bengal selected, all districts, all subdivisions, all hospital types and all grades. The inactive status filter was left at its default. Both on-screen result tables and both spreadsheet downloads were checked.

| File | Scope | Records |
| --- | --- | ---: |
| active.csv | Active table, 524 public and 2,356 private | 2,880 |
| inactive.csv | Inactive table, retaining the reported reason | 206 |
| review.csv | Active spreadsheet only, absent from both tables | 9 |
| districts.csv | Totals by district | 23 |

## Reconciliation

The active and inactive tables each had consecutive serial numbers and unique nine-digit hospital codes. No code occurred in both tables. The active spreadsheet contained 1,903 codes. Of these, 1,894 matched the active table by code, name, district and facility type. The inactive spreadsheet contributed 129 matching addresses. The CSV files omit contact details. Source spellings and address repetitions may remain.

The active table had 986 codes absent from the spreadsheet. All 986 displayed zero admissions in the table. The portal did not establish the reason for the discrepancy or the timeframe of that counter. Never use that field as evidence of available beds, current admissions, or refusal. Keep the nine spreadsheet-only entries out of ranking pending separate verification.

## Use in SETU

The scheme's hospital code identifies its directory entry. A matching facility name alone is insufficient to identify a physical branch. Match with independent branch information and review ambiguous candidates. Refresh both lists together, flag conflicts, and retain the retrieval date. Never infer patient eligibility, a covered procedure, emergency capability, admission, or cashless approval from this snapshot. The server-side lookup uses the active list and excludes inactive and review-only records.
