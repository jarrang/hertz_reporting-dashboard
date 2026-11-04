# GA4 daily refresh

Source from the completed November MVP, not a fresh export from the live Google project or SFMC receiver. The reader and decimal helper use the cleaned-up file names confirmed during handover. The reader's existing function name is retained because the controller calls it.

| File | Destination / purpose |
|---|---|
| `apps-script/GA4MVP.gs` | Daily controller and one-date-at-a-time uploader |
| `apps-script/GA4Reader.gs` | `testGa4ReadOnly(reportDate)`, one GA4 report per date |
| `apps-script/DecimalHelpers.gs` | `sfmcDecimal_(value, scale)`, string-based decimal rounding |
| `apps-script/appsscript.json` | AnalyticsData service and required scopes |
| `ga4-ingest.ssjs.html` | JSON Code Resource at `https://pub.emails.hertz.com/ga4-ingest` |
| `../automation/005-promote-ga4-data.sql` | Update `RPT_GA4_DailyCampaign` from a validated complete batch |

Source property: `269495691`; currency: USD; property date zone: America/New_York. Reports filter Email traffic and campaign names containing `H_EU`. Each refresh processes the previous 14 complete property dates, repeating recent dates so revised GA4 metrics update existing keys.

Apps Script uses private Script Property `SFMC_INGEST_TOKEN`. The receiver stores its SHA-256 value in `EXPECTED_TOKEN_HASH`; replace `REPLACE_WITH_INGEST_TOKEN_SHA256` only in an untracked deployment copy. This token is unrelated to the reporting gateway key.

Keep `SFMC_GA4_MVP_STATE`, `SFMC_GA4_MVP_TIMER` and `SFMC_GA4_MVP_ENABLED`. Production functions are `installGa4DailyRefresh`, `startGa4DailyRefresh`, `runGa4DailyRefreshWorker` and `stopGa4DailyRefresh`. Installing creates the daily trigger and starts immediately. Do not rerun the installer just to back up or rename files.

The first date runs immediately; a temporary minute trigger handles subsequent dates. Completed dates are checkpointed. Three consecutive failures or a 45-minute window deadline stop the temporary trigger; `startGa4DailyRefresh` resumes the current window. The daily trigger remains. Stopping uploads does not disable SFMC promotion.

The receiver writes `RPT_GA4_DailyCampaign_STAGE` and `RPT_GA4_RunControl`, in Reporting Foundation > Staging. Live `RPT_GA4_DailyCampaign` remains in Reporting Foundation. Promotion is the first sequential Dashboard activity, before 010, using **Update** to preserve history outside the refreshed window.

The MVP rejects empty source dates and dates with 2,000 or more rows. Returned zero metrics are supported; campaign/date rows that disappear entirely are not automatically cleared from the live table. Incomplete batches are excluded from promotion. Current downstream matching, insight preparation and publication source is backed up under `../automation/` as live 060, 065 and 120.
