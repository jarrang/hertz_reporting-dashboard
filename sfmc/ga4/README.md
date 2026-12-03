# GA4 daily refresh

The daily controller, decimal helper and manifest were checked against the supplied December source. The live GA4 reader includes the campaign case-variant fix. Its function name is retained because the controller calls it.

| File | Destination / purpose |
|---|---|
| `apps-script/GA4MVP.gs` | Daily controller and one-date-at-a-time uploader |
| `apps-script/GA4Reader.gs` | `testGa4ReadOnly(reportDate)`, one GA4 report per date |
| `apps-script/DecimalHelpers.gs` | `sfmcDecimal_(value, scale)`, string-based decimal rounding |
| `apps-script/appsscript.json` | AnalyticsData service and required scopes |
| `ga4-ingest.ssjs.html` | JSON Code Resource at `https://pub.emails.hertz.com/ga4-ingest` |
| `../automation/005-promote-ga4-data.sql` | Update `RPT_GA4_DailyCampaign` from a validated complete batch |

The daily reader uses USD and the GA4 property's America/New_York reporting date. Reports filter Email traffic and campaign names containing `H_EU`. Campaign names that differ only by case are combined using a GA4 query across those exact variants, which preserves the API's average purchase revenue calculation. Each refresh processes the previous 14 complete property dates, repeating recent dates so revised GA4 metrics update existing keys.

Apps Script uses private Script Property `SFMC_INGEST_TOKEN`. The receiver stores its SHA-256 value in `EXPECTED_TOKEN_HASH`; replace `REPLACE_WITH_INGEST_TOKEN_SHA256` only in an untracked deployment copy. This token is unrelated to the reporting gateway key.

Keep `SFMC_GA4_MVP_STATE`, `SFMC_GA4_MVP_TIMER` and `SFMC_GA4_MVP_ENABLED`. Production functions are `installGa4DailyRefresh`, `startGa4DailyRefresh`, `runGa4DailyRefreshWorker` and `stopGa4DailyRefresh`. Installing creates the daily trigger and starts immediately. Do not rerun the installer just to back up or rename files.

The first date runs immediately; a temporary minute trigger handles subsequent dates. Completed dates are checkpointed. Three consecutive failures or a 45-minute window deadline stop the temporary trigger; `startGa4DailyRefresh` resumes the current window. The daily trigger remains. Stopping uploads does not disable SFMC promotion.

The receiver writes `RPT_GA4_DailyCampaign_STAGE` and `RPT_GA4_RunControl`, in Reporting Foundation > Staging. Live `RPT_GA4_DailyCampaign` remains in Reporting Foundation. Promotion is the first sequential Dashboard activity, before 010, using **Update** to preserve history outside the refreshed window.

The MVP rejects empty source dates and dates with 2,000 or more rows. Returned zero metrics are supported; campaign/date rows that disappear entirely are not automatically cleared from the live table. Incomplete batches are excluded from promotion. Current downstream matching, insight preparation and publication source is backed up under `../automation/` as live 060, 065 and 120.

## December campaign rankings

Campaigns now has independent EU and All Emails rankings with market, audience and stage scopes and daily campaign details. The daily publisher is `apps-script/GA4CampaignRankings.gs` and reads a Sheets cache through `apps-script/GA4CampaignRankingsCache.gs`. It writes the snapshots and detail records through `ga4-campaign-rankings.ssjs.html`. This copy includes the receiver correction validated on 3 December.

The rankings receiver uses `EXPECTED_TOKEN_HASH` with a placeholder in source. In the live script, `GA4_RANKINGS_ENDPOINT` and `GA4_RANKINGS_CACHE_ID` identify the receiver and spreadsheet. Use a private configuration store for live values. The supplied live Apps Script manifest includes the spreadsheet scope required by the cache.

The ranking cache uses the **Daily GA4** tab. The `refreshGa4CampaignRankings` daily trigger is configured around 10:30 Europe/London. `RPT_GA4_CampaignRankings` uses `SnapshotKey` (Text 40, primary key), `EUJson` (Text 4000) and `AllJson` (Text 4000). The [schema register](../schemas/README.md) records the live field settings in **Dashboard / Published**. Retention still needs confirmation.

The live `apps-script/GA4RankingsBackfill.gs` is included. It supplies the date helpers used by the scheduled publisher. The backfill worker is for populating the cache on setup or recovery. Historical cache contents and live Script Properties must be restored separately. The original ingest receiver was compared with the supplied 2 December exports and matches after credential and whitespace normalisation.
