# Current dashboard activities

Live 060, 065 and 120 were supplied by Rob on 4 November 2026. The source below preserves their logic and comments, with chat formatting escapes removed. 005 matches the subsequently supplied live promotion query. The December source review also reconciled the 010, 020 and 130 script logic with the supplied live source, using the existing repository formatting.

| File / activity | Target | Data action | External key |
|---|---|---|---|
| `005-promote-ga4-data.sql` | `RPT_GA4_DailyCampaign` | Update | `F1FDC2E8-3128-491A-9D8C-F2222DCE5193` |
| `010-begin-reporting-run.ssjs.html` | Script activity | Not applicable | `eb5c5f3f-b2b6-444b-9087-4c223bf43422` |
| `020-register-reporting-periods.ssjs.html` | Script activity | Not applicable | `aea28aef-f2bf-46a8-ba82-c97c4db80674` |
| `060-build-campaign-pages.sql` | `RPT_UI_Campaign` | Append | `B55C056F-683D-486F-895A-9517BAE2D90A` |
| `065-build-email-insights.sql` | `RPT_UI_EmailInsight` | Append | `CBCDADE2-E25A-4915-BC12-E8CDB9CD2267` |
| `120-publish-reporting-run.ssjs.html` | Script activity | Not applicable | `f33b5c94-b49f-476e-9b7f-c16db9bcb238` |
| `130-cleanup-reporting-runs.ssjs.html` | Script activity | Not applicable | `7ce38f91-f8bf-46f6-87af-e425ab91b143` |

005 is in `Query/Jarrang/Reporting/Google Analytics`. 060 and 065 are in `Query/Jarrang/Reporting/Dashboard`. 010, 020, 120 and 130 are in `Scripts/Jarrang/Reporting/Dashboard`.

## Captured sequence

The December backup records this order. Confirm the live sequence before restoring an automation. The Engagement reader also depends on activity 115, which is missing from this capture.

`005 → 010 → 020 → 030 → 040 → 050 → 060 → 065 → 070 → 080 → 090 → 100 → 110 → 120 → 130`

Eight activities in the recorded sequence still need comparison with live source. In particular, the October copy of 030 predates the exclusion of jobs in the Test Send Emails folder. Preserve that exclusion and retain small sends in other folders. Use the captured 060, 065 and 120 files above for the GA4 contract. Treat the [October activities](../reference/2026-10-08/automation/) as historical.

## GA4 contract

060 preserves BAU eligibility and 25-row pagination. It aggregates the live GA4 table within each reporting period and matches `UPPER(CampaignName)` to `UPPER(EmailName)`. Reused names are counted before market/audience/stage scope expansion, so narrower dashboard filters do not turn a multi-job match into a unique match. Metrics are withheld for ambiguous matches. Status precedence is NO_DATA, MULTI_JOB, PARTIAL, then MATCHED. PARTIAL reflects period-level distinct-date coverage, not per-campaign traffic-day coverage.

065 prepares click-ranked sends, PNT/RM totals and exactly five revenue slots per period/scope. Revenue candidates must be MATCHED/PARTIAL with positive revenue; order is revenue DESC, transactions DESC, JobID DESC. Empty slots have NULL JobID. The three SELECT branches carry the same eight GA4 output columns as the Campaign and Overview readers: sessions, engaged sessions, views, transactions, purchase revenue, ecommerce purchases, key events and match status.

120 validates three periods and 117 scopes per period. Each scope requires `MIN(5, CampaignCount) + 7` rows, up to twelve. It checks row identity/order, stage totals, duplicate jobs, positive eligible revenue and contiguous empty revenue slots before writing READY. Its per-period insight read requests at most 1,405 rows, including the overflow guard. This matches the current Overview's thirteen-row per-scope lookup budget.

The September-only import note in 060's header is retained from the supplied live source. It is not an assertion of current GA4 history. Use the [schema register](../schemas/README.md) for field definitions and outstanding checks. SQL casts alone cannot confirm live field settings.
