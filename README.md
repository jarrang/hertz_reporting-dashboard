# Hertz EMEA reporting dashboard

Source for the SFMC reporting dashboard, its GA4 refresh and the earlier static preview.

The four production CloudPages and live activities **060, 065 and 120** were reconciled with Rob's SFMC source on **4 November 2026**. The December update adds Campaigns rankings and drill-down, GA4 ranking sources and the reporting monitor. Private values are represented by placeholders. Some remaining automation, Foundation and gateway components are still October references. See [current restore gaps](sfmc/README.md#december-source-updates).

## Where to start

| Location | Contents | Status |
|---|---|---|
| [`sfmc/cloudpages/`](sfmc/cloudpages/) | Overview, Campaigns, Database and Audience Health | December Campaigns and three November exports, with placeholders |
| [`sfmc/ga4/`](sfmc/ga4/) | Apps Script reader, controller, decimal helper and ingestion receiver | GA4 ingest and rankings source, including the December reader and backfill |
| [`sfmc/automation/`](sfmc/automation/) | GA4 promotion, campaign pages, email insights and publication | Current copies of 005, 010, 020, 060, 065, 120 and 130 |
| [`sfmc/monitoring/`](sfmc/monitoring/) | Reporting Health Monitor and error log schema | December supplied script; live schedule and notification settings to verify |
| [`sfmc/reference/2026-10-08/`](sfmc/reference/2026-10-08/) | Earlier automation, Foundation SQL, gateway Worker and detailed reference | Dated reference; contains superseded GA4-related steps |
| [`docs/`](docs/) | Five-page static concept with generated sample figures | Earlier preview; does not represent the current live dashboard |

Read [`sfmc/README.md`](sfmc/README.md) for the page/data mapping and deployment notes, and [`sfmc/REVIEW.md`](sfmc/REVIEW.md) for comparison findings and remaining source gaps.

## Current workflow

Apps Script refreshes the previous 14 complete GA4 property dates into staging. The first step of **Daily Dashboard Refresh**, `005-promote-ga4-data`, updates the live GA4 table from a validated complete batch. The remaining activities prepare and publish the `RPT_UI_*` tables. The dashboard reads one `READY` run through native SFMC lookups, behind the Cloudflare gateway.

Latest supplied schedules use **Europe/London**: GA4 starts around 07:00, **RPT - Daily Warehouse Refresh** at 07:15, and **Daily Dashboard Refresh** at 08:45. GA4 report dates remain based on **America/New_York**. These schedules are account settings, not deployed by this repository.

## Maintaining the source

1. Export the complete CloudPage after an approved live change.
2. Replace its private gateway key with `REPLACE_WITH_PRIVATE_GATEWAY_KEY` before committing it under `sfmc/cloudpages/`.
3. Update its SHA-256 in `sfmc/cloudpages/snapshot.json` and record material changes in the source guide.
4. Run `node scripts/check-sources.mjs` before opening a pull request.

Make deployment copies outside tracked source, for example under `.private/`, and restore credentials there. Nothing here automatically publishes to SFMC or Cloudflare. Do not overwrite live GA4 activities with historical files.

## Static preview

Open `docs/index.html` locally, or use GitHub Pages with `main` and `/docs`. Its shared CSS and JavaScript remain under `docs/assets/`. The preview includes an Automations concept page that is not among the four supplied production CloudPages. Its sample provider, simulated delays and figures must not be used in production.
