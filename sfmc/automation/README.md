# Current dashboard activities

Live 060, 065 and 120 were supplied by Rob on 4 November 2026. The source below preserves their logic and comments, with chat formatting escapes removed. 005 comes from the completed November ingestion MVP.

| File / activity | Target | Data action | External key |
|---|---|---|---|
| `005-promote-ga4-data.sql` | `RPT_GA4_DailyCampaign` | Update | Not supplied |
| `060-build-campaign-pages.sql` | `RPT_UI_Campaign` | Append | Not supplied |
| `065-build-email-insights.sql` | `RPT_UI_EmailInsight` | Append | `CBCDADE2-E25A-4915-BC12-E8CDB9CD2267` |
| `120-publish-reporting-run.ssjs.html` | Script activity | Not applicable | `f33b5c94-b49f-476e-9b7f-c16db9bcb238` |

065 is in `Query/Jarrang/Reporting/Dashboard`. 120 is in `Scripts/Jarrang/Reporting/Dashboard`.

Keep all activities in separate sequential steps, in this order:

`005 → 010 → 020 → 030 → 040 → 050 → 060 → 065 → 070 → 080 → 090 → 100 → 110 → 120 → 130`

The other activity definitions are historical copies under `../reference/2026-10-08/automation/`. Never select the archived 060, 065 or 120 instead of these current versions.

## GA4 contract

060 preserves BAU eligibility and 25-row pagination. It aggregates the live GA4 table within each reporting period and matches `UPPER(CampaignName)` to `UPPER(EmailName)`. Reused names are counted before market/audience/stage scope expansion, so narrower dashboard filters do not turn a multi-job match into a unique match. Metrics are withheld for ambiguous matches. Status precedence is NO_DATA, MULTI_JOB, PARTIAL, then MATCHED. PARTIAL reflects period-level distinct-date coverage, not per-campaign traffic-day coverage.

065 prepares click-ranked sends, PNT/RM totals and exactly five revenue slots per period/scope. Revenue candidates must be MATCHED/PARTIAL with positive revenue; order is revenue DESC, transactions DESC, JobID DESC. Empty slots have NULL JobID. The three SELECT branches carry the same eight GA4 output columns as the Campaign and Overview readers: sessions, engaged sessions, views, transactions, purchase revenue, ecommerce purchases, key events and match status.

120 validates three periods and 117 scopes per period. Each scope requires `MIN(5, CampaignCount) + 7` rows, up to twelve. It checks row identity/order, stage totals, duplicate jobs, positive eligible revenue and contiguous empty revenue slots before writing READY. Its per-period insight read requests at most 1,405 rows, including the overflow guard. This matches the current Overview's thirteen-row per-scope lookup budget.

The September-only import note in 060's header is retained from the supplied live source. It is not an assertion of current GA4 history. Current DE field definitions are not included in this export, and SQL CASTs must not be treated as evidence of live DE schema settings.
