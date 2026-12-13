# Getting started with Hertz reporting

The dashboard gives the Hertz EMEA team five views of their email and audience reporting. **Overview** shows email performance and highlights. **Campaigns** shows individual sends and GA4 revenue rankings. **Database** shows the stored and marketable audience. **Audience Health** shows subscriber acquisition and its sources. **Engagement** shows overlaps between email and rental signals for the covered marketable audience.

SFMC prepares the data once a day. The CloudPages read those prepared results. Cloudflare Access controls who can open the dashboard and the Worker routes requests to the right page.

For release checks, use the [release procedure](RELEASING.md). The reader for Engagement references activity 115. Confirm the live folder and activity order before recovery.

## How the daily refresh works

| UK time | Job | What it does |
| --- | --- | --- |
| Around 07:00 | Apps Script `startGa4DailyRefresh` | Reads the previous 14 complete GA4 reporting dates for tagged email campaigns. Uploads them through `ga4-ingest` into SFMC staging and records which batches complete. |
| 07:15 | **RPT - Daily Warehouse Refresh** | Prepares the SFMC reporting tables used by the dashboard, including email activity and stored and marketable audience snapshots. |
| 08:45 | **Daily Dashboard Refresh** | Promotes a validated GA4 batch, registers Month, Quarter and YTD periods and builds the dashboard tables. Step 120 marks the run `READY` once the prepared output passes its checks. |
| Around 10:30 | Apps Script `refreshGa4CampaignRankings` | Refreshes the recent dates in the **Daily GA4** Sheets cache. Publishes EU and All Emails rankings and their daily drill-down data through `ga4-campaign-rankings`. |
| 11:37 | **Reporting Health Monitor** | Checks warehouse and dashboard freshness, the principal page inputs and GA4 delivery. See the [monitor notes](monitoring/README.md) for the schedule and notification test. |

These are the supplied schedules. Check the live configuration before changing them. GA4 uses **America/New_York** to decide which reporting date an event belongs to. The schedules above are UK local time.

The warehouse's latest stored audience snapshot sets the dashboard cutoff. The dashboard reports event data through the preceding day. Each CloudPage uses the latest `READY` run and reads the results for that same `RunID`, so the previous report can remain available while a new one is building. **Check the refresh timestamp before assuming a page that loads contains current data.**

### The two GA4 feeds

The **daily ingest** enriches the existing SFMC email report. It uses the GA4 **Session manual campaign name** to match an eligible SFMC send. A reused campaign name can produce an ambiguous match, in which case the send-level GA4 figures are withheld.

The **Campaigns rankings** use GA4 **Session campaign** and cover Email traffic directly. The EU list uses the `_EU` campaign marker. All Emails includes global campaigns. These lists use the selected reporting period, market, audience and send-stage scope. A ranked campaign’s daily detail can be available even when there is no matching SFMC send. See the [GA4 notes](ga4/README.md) for the reader, cache, receivers and Apps Script settings.

## Find the assets in SFMC

The folder paths below are relative to the relevant SFMC asset browser.

| Where to look | What you’ll find |
| --- | --- |
| **Automation Studio → Automations** | Search for **RPT - Daily Warehouse Refresh**, **Daily Dashboard Refresh** and **Reporting Health Monitor**. Open **Workflow** for step order and **Activity** for run history and notifications. |
| **Query / Jarrang / Reporting / Reporting Foundation** | Warehouse SQL activities. The [warehouse register](foundation/README.md) lists the live activities, step order, targets and keys. |
| **Query / Jarrang / Reporting / Google Analytics** | `005-promote-ga4-data`, the first query in **Daily Dashboard Refresh**. |
| **Query / Jarrang / Reporting / Dashboard** and **Scripts / Jarrang / Reporting / Dashboard** | The dashboard build queries and scripts. Use the [activity register](automation/README.md) for step order, targets and external keys where recorded. |
| **Data Extensions / Jarrang / Reporting / Reporting Foundation** | Warehouse reporting data and `RPT_GA4_DailyCampaign`, the promoted GA4 data used for send-level metrics. **Staging** holds `RPT_GA4_DailyCampaign_STAGE` and `RPT_GA4_RunControl`, plus the two marketable stages. |
| **Data Extensions / Jarrang / Reporting / Dashboard / Control** | `RPT_UI_Run` records build status and completion time. `RPT_UI_Period` stores the reporting windows. `RPT_Reporting_HealthLog` records monitor failures. |
| **Data Extensions / Jarrang / Reporting / Dashboard / Working** | `RPT_UI_JobStage`, the prepared list of eligible email jobs used during the build. |
| **Data Extensions / Jarrang / Reporting / Dashboard / Published** | `RPT_UI_EmailPeriod`, `RPT_UI_Campaign`, `RPT_UI_EmailInsight`, `RPT_UI_AudiencePeriod` and `RPT_UI_AcquisitionPeriod`. Engagement also reads `RPT_UI_EngagementPeriod`. Confirm its live folder. This folder also holds the separate `RPT_GA4_CampaignRankings` store. |
| **CloudPages / Jarrang / Reporting Dashboard** | Landing Pages **index**, **campaigns**, **database**, **audience-health** and **engagement**, plus JSON Code Resources **GA4 Ingest** and **GA4 Campaign Rankings**. Keep **Diagnostics** unpublished. The [v2 reader check](../checks/Hertz-Reader-Checks.txt) runs on sample rows and covers all five readers. See the [page map](README.md#pages-and-prepared-data). |

See the [schema register](schemas/README.md) for captured field settings and restore gaps.

The Google project is **Hertz GA4 Reporting - MVP**. Its **Triggers** and **Executions** show the schedule and results for the two GA4 feeds. The repository copies are under [Apps Script source](ga4/apps-script/).

## Where to start when something looks wrong

| What you see | First check |
| --- | --- |
| All views show an old refresh time | Find the latest `READY` run in `RPT_UI_Run`. Check the Warehouse Refresh and Daily Dashboard Refresh histories, then the date of the latest stored audience snapshot. |
| Send-level GA4 metrics are missing | Check the ingest worker in Apps Script, the latest `Complete` batch in `RPT_GA4_RunControl` and step 005. A completed dashboard build can reuse an older valid GA4 batch. For one affected send, check its GA4 match status. |
| EU or All Emails rankings are missing | Check `refreshGa4CampaignRankings` in Apps Script, the Sheets cache and the ranking snapshots for the published period. Empty ranked lists are valid when no campaigns qualify. |
| The monitor emailed an error | Open `RPT_Reporting_HealthLog` in **Dashboard / Control** and read the latest **Details**. The run ID, when present, links the issue to the dashboard build in `RPT_UI_Run`. |
| The dashboard cannot be opened or sign-in fails | Check Cloudflare Access and the Worker routes. The SFMC monitor checks prepared data and does not test browser access. Use the [gateway notes](README.md#gateway-and-credentials) when checking the origin configuration. |

For changes, start with the [CloudPage guide](CLOUDPAGES.md). It maps each view to the editable files and shared code. The [static preview](../docs/index.html) uses sample figures.
