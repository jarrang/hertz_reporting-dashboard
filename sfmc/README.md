# SFMC reporting source

For the current five-page build, use [CloudPages](CLOUDPAGES.md) and the [release procedure](RELEASING.md).

New to the dashboard? Start with the [developer guide](GETTING_STARTED.md) for the workflow and SFMC folder locations.

Each file in `cloudpages/` contains its own server reader, configuration, styles and browser code. See [December source updates](#december-source-updates) for the origin of the saved copies.

## Pages and prepared data

| CloudPage | Gateway path | Page-specific data |
|---|---|---|
| `reporting-dashboard-index.html` | `/` | `RPT_UI_EmailPeriod`, `RPT_UI_EmailInsight` |
| `reporting-dashboard-campaigns.html` | `/campaigns` | `RPT_UI_EmailPeriod`, `RPT_UI_Campaign`, `RPT_GA4_CampaignRankings` |
| `reporting-dashboard-database.html` | `/database` | `RPT_UI_AudiencePeriod` |
| `reporting-dashboard-audience-health.html` | `/audience-health` | `RPT_UI_AudiencePeriod`, `RPT_UI_AcquisitionPeriod` |
| `reporting-dashboard-engagement.html` | `/engagement` | `RPT_UI_EngagementPeriod` |

Each page first reads `RPT_UI_Run` and `RPT_UI_Period`. Configuration uses dashboard `HERTZ_EMEA`, definition `ui_v2`, periods MONTH/QUARTER/YTD and twelve markets: BE, CZ, DE, ES, FR, GB, IT, LU, NL, NO, SE and SK, plus ALL.

The reader selects the latest `READY` run by `CompletedAt DESC, RunID DESC`, then uses that RunID for the prepared UI data. Campaign rankings use separate dated snapshot keys. It uses native `LookupOrderedRows`, page-specific row budgets and 25-row campaign/source pagination. Report pages make no writes, REST/SOAP calls, WSProxy retrievals or GA4 requests. Missing required data prevents a complete-looking report; missing optional overview insights leave those panels unavailable.

## Current behaviour

- Overview and Campaigns include GA4 campaign details. `MATCHED` and `PARTIAL` rows can display metrics; `MULTI_JOB` withholds them to avoid attributing a shared identifier to one sending job. `NO_DATA` displays an unavailable message. Average transaction value is purchase revenue divided by transactions.
- Overview expects five prepared `TOP_GA4` revenue slots: `REVENUE:1` through `REVENUE:5`, SortOrder 8-12. Empty slots are permitted after populated slots. Its insight lookup budget is 13, including an overflow guard. Click-ranked sends and PNT/RM comparison rows remain part of that dataset.
- Database includes Stored/Marketable population selection. This browser view of prepared values uses `#population=MARKETABLE`, not a new gateway query parameter. Overall marketable member/non-member composition can use two extra bounded native lookups from the same run. Missing marketable composition never falls back to stored composition.
- Campaigns and Audience Health offer a single-page CSV and a complete export for paginated selections. They stop when pages, run IDs, filters or record identities disagree.
- Engagement reads its own prepared snapshot for ten covered markets. The signal selection lives in the browser hash.
- Headers show the published refresh time in Europe/London and warn after 36 hours.

Editable files live in `src/`. The old September generator and the static sample pages predate this release. See [CloudPages](CLOUDPAGES.md) before rebuilding.

## Gateway and credentials

All five pages deny access before report lookups unless `X-Jarrang-Report-Key` matches their configured private value. **This is a directly compared key, not a stored hash.** Repository copies use `REPLACE_WITH_PRIVATE_GATEWAY_KEY`, which fails the guard until configured.

Make an untracked deployment copy and restore the existing private value used by the Worker's `REPORT_ORIGIN_KEY` secret. Publish through the existing SFMC URLs. Never commit this value or put it in browser code or a URL. The GA4 ingestion token is a separate credential.

Latest exports link to `https://hertz-reporting-gateway.jarrang-limited.workers.dev`. The Worker under `reference/2026-10-08/security/` is historical source. Cloudflare Access policies, allowed identities, secrets and any custom hostname are external settings not re-exported for this review.

## Automation and source status

The December backup recorded the following activity order. The Engagement reader also references activity 115. Confirm the current workflow, including 030 and 115, before any automation restore.

`005 → 010 → 020 → 030 → 040 → 050 → 060 → 065 → 070 → 080 → 090 → 100 → 110 → 120 → 130`

`automation/` contains reconciled copies of steps 005, 010, 020, 060, 065, 120 and 130. The [activity register](automation/README.md) lists their targets, actions and known external keys. The other eight recorded steps have dated October copies. The archived 030 predates the test-folder exclusion. See the [activity register](automation/README.md#captured-sequence) for restore gaps.

Use the current `automation/` copies of 060, 065 and 120. The archived variants predate the GA4 contract. Current 060 aggregates GA4 by case-insensitive campaign name and selected period, withholding metrics for names shared by multiple eligible jobs. Its coverage status counts distinct GA4 dates across the period, not dates with traffic for each campaign. Current 065 adds five revenue slots per scope; current 120 validates those slots before publishing, matching the live Overview reader. The supplied 060's introductory September-only coverage note is historical commentary and is preserved verbatim; it does not describe current ingestion coverage.

The field names and types for `RPT_UI_Campaign` and `RPT_UI_EmailInsight` are captured in the schema register. The screenshots show the keys and upper field flags. Lower field flags and retention remain to verify.

The [warehouse register](foundation/README.md) lists all 19 supplied Warehouse Refresh queries, their steps and target actions. Diagnostic and one-off backfill files remain under the dated reference. See the [schema register](schemas/README.md) for the live Data Extension captures and remaining field settings.

## Checks and deployment

Run `node scripts/check-sources.mjs` from the root. It verifies page hashes, JavaScript syntax, credential placeholders and access gating. It does not connect to SFMC, validate native SQL or publish anything.

For a page-only deployment, restore the gateway value in untracked copies, publish approved pages and check access, filters, pagination, exports and campaign details through the gateway. Validate revised SQL and a full reporting refresh separately when changing an automation.

## December source updates

The RC2 build dated 13 December uses five reviewed inputs from 12 December. The [release record](RELEASE.md) separates reported publication from source verification. The previous backup included four pages. See [reviewed input hashes](releases/2026-12-12.json) and the [generated manifest](cloudpages/snapshot.json). Compare fresh SFMC exports after publishing. Neither manifest proves which version is live.

See [GA4 source and restore gaps](ga4/README.md) for the live GA4 reader and backfill source, the rankings publisher, cache and corrected receiver. See [Reporting Health Monitor](monitoring/README.md) for the separate monitoring automation and log schema. The monitor is active on a daily schedule. Its notification delivery still needs confirmation.
