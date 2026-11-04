> Historical reference from the October package. See [the current source guide](../../README.md) before using it. Deployment statements and inline source below describe that package, not a fresh export of the live automation.

# Prepared email insights - implementation

This update moves the overview's top-five ranking into Daily Dashboard Refresh and combines the ranking and send-stage comparison into one native DE lookup. It uses the existing prepared campaign and email totals. No SOAP, REST, WSProxy, external request or Foundation aggregation is added to the CloudPages.

## 1. Create one reporting DE

Create a Standard, non-sendable DE in `Data Extensions/Jarrang/Reporting/Dashboard/Published`:

- **Name:** `RPT_UI_EmailInsight`
- **External key:** `RPT_UI_EmailInsight` (recommended for this new DE)
- **Send relationship:** none
- **Built-in retention:** off; step 130 removes obsolete runs with the other reporting data
- **Defaults:** none

Create each field below separately. All four primary-key fields form one composite key.

| Field | Type | Length / precision | Primary key | Nullable |
|---|---|---|---|---|
| RunID | Text | 36 | Yes | No |
| PeriodKey | Text | 36 | Yes | No |
| ScopeKey | Text | 100 | Yes | No |
| RowKey | Text | 32 | Yes | No |
| RowType | Text | 10 | No | No |
| SortOrder | Number | - | No | No |
| JobID | Number | - | No | Yes |
| EmailName | Text | 200 | No | Yes |
| SendDate | Date | - | No | Yes |
| MarketCode | Text | 10 | No | Yes |
| AudienceType | Text | 12 | No | Yes |
| SendStage | Text | 10 | No | No |
| Sends | Decimal | 18,0 | No | Yes |
| Delivered | Decimal | 18,0 | No | Yes |
| Bounces | Decimal | 18,0 | No | Yes |
| UniqueOpens | Decimal | 18,0 | No | Yes |
| UniqueClicks | Decimal | 18,0 | No | Yes |
| Unsubscribes | Decimal | 18,0 | No | Yes |
| Complaints | Decimal | 18,0 | No | Yes |

Campaign metadata is NULL on stage-total rows. Metrics preserve their source values; nullable metrics permit missing campaign figures to remain unavailable rather than being converted to zero. Prepared stage totals include the measured zeros already produced by step 040.

## 2. Add query activity 065

Create `065-build-email-insights` under `Query/Jarrang/Reporting/Dashboard`. Use `automation/065-build-email-insights.sql` in full.

| Setting | Value |
|---|---|
| Target | RPT_UI_EmailInsight |
| Data action | **Append** |
| Recommended external key | 065-build-email-insights |
| Position | Its own sequential step immediately after 060 and before 070 |

The revised Daily Dashboard Refresh has **14 sequential activities**:

`010 → 020 → 030 → 040 → 050 → 060 → 065 → 070 → 080 → 090 → 100 → 110 → 120 → 130`

Keep 040 and 050 in their separate existing steps. 065 requires the campaign rows from 060 and the totals from 040. There are no changes to the existing 010-060 or 070-110 activity sources for this update, and no existing UI DE fields need adding.

## 3. Replace two script activities

- Replace **120** in full with `automation/120-publish-reporting-run.ssjs.html`. Before publishing, it checks all three email periods, the 117 configured scopes per period, the expected ranked-send and stage-row counts, rank positions, duplicate sends and stage totals against their prepared sources. An incomplete insight dataset marks the BUILDING run FAILED, keeping the previous READY run visible. Existing core checks remain.
- Replace **130** in full with `automation/130-cleanup-reporting-runs.ssjs.html`. It now includes `RPT_UI_EmailInsight` in the existing coordinated cleanup. Retention settings and customer/source DEs remain as before.

The checks derive the scope count from 120's market list, three audience choices and three stages. Keep that list aligned with the preparation queries and CloudPages if markets change later. Validation performs bounded reads inside the automation, rather than per-scope calls on page load. With today's configuration, each period has at most 819 insight rows.

## 4. Run a complete refresh, then publish the pages

1. Save and validate 065, then save the updated 120 and 130 scripts. Confirm their targets, actions and sequential positions.
2. Run the complete Daily Dashboard Refresh from 010. Do not rerun 065 with Append against the same BUILDING RunID. If a build fails, correct the cause and start a new full run.
3. Confirm all 14 activities complete and the new run is READY. Record 065's duration on the first SFMC run.
4. Replace and publish all four files in `cloudpages/`, preserving any live access-check or configuration integrations you have added since the exported source. The four files contain the same revised reader. Use the existing URLs.
5. Check the overview with ALL, PNT and RM stage filters, both audiences, and CZ/SK. The top-five panel follows every selected email filter; the comparison always shows PNT and RM for the selected period, market and audience.

`ui_v2` is retained because this is an additional presentation dataset. The reader uses only the chosen READY RunID for both core and insight data. If a retained older run lacks the new rows, or the optional lookup fails, both insight panels show their unavailable state and the core report still loads. It never switches to another run or performs on-demand ranking or stage lookups.

## Prepared row contract

| RowType | RowKey | SortOrder | Meaning |
|---|---|---|---|
| TOP_SEND | TOP:1 through TOP:5 | 1 through 5 | Ranked send, including full campaign details |
| STAGE | STAGE:PNT | 6 | Prepared initial-send totals |
| STAGE | STAGE:RM | 7 | Prepared remail totals |

Every scope contains two stage rows plus `MIN(5, CampaignCount)` ranked-send rows. Ranking uses `UniqueClicks DESC, Delivered DESC, JobID DESC`, with a distinct rank per job even when click counts tie. It covers the entire prepared period, not just the campaign table's current page. A scope with no campaigns has two stage rows and an empty, available top-five panel. A scope with fewer than five campaigns shows the available sends.

The stage rows are copied into each ALL/PNT/RM view scope, so the CloudPage can retrieve the complete panel dataset with exact RunID, PeriodKey and ScopeKey filters. Counts must not be summed across these duplicated view scopes.

The reader requests a maximum of eight rows in one lookup, ordered by prepared SortOrder. The eighth is an overflow guard; a valid scope returns at most seven. Sorting this tiny prepared set is presentation ordering, not ranking the campaign dataset. No additional network requests are made by the browser.

There are always **702 STAGE rows per complete run** (3 periods × 13 markets × 3 audiences × 3 stages × 2 comparison rows). TOP_SEND rows vary between zero and 1,755. Total insight rows are at most **2,457**. Stage rows with zero totals are valid measured outputs, not unavailable placeholders.

## Other improvements included

- Campaign popups compare open and click through rates against the selected period totals, labelled “versus this selection”. The selected send is included in that reference. Rates use aggregate counts, not averages of send percentages.
- The Database page includes marketable percentage, sorting of its loaded market rows and links that apply a market filter. Eligibility remains before reservation suppression.
- Database and acquisition CSV exports use already-loaded rows. Acquisition export is explicitly limited to the displayed source page.
- A notice appears only when the loaded refresh timestamp is more than 36 hours old. An unavailable timestamp does not claim the report is stale.

These features use browser-side presentation calculations and loaded data. They require no additional automation activity or lookup beyond the prepared-insights update above.

## Verification

Local checks exercise the preparation SQL with multiple runs, periods, scopes, click-count ties, an out-of-page winning send, fewer than five campaigns, empty scopes and distinct PNT/RM totals. Reader checks cover one bounded insight lookup, filter isolation, malformed/incomplete rows and older runs. Publication and cleanup are checked with simulated native platform functions. Existing metrics, exports and UI calculations are regression-checked.

Native SFMC SQL validation, automation runtime and published-page visual checks still need completing during deployment. No live SFMC changes are made by this package.
