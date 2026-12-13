# Hertz EMEA reporting dashboard

Source for the SFMC reporting dashboard, its GA4 refresh and the earlier static preview.

The five reporting views are assembled locally from [editable source](sfmc/src/). The five pages in `2026.12.13-rc2` were reported published on 13 December. See the [release record](sfmc/RELEASE.md) for the remaining checks and the [release procedure](sfmc/RELEASING.md) for future updates.

## Where to start

Start with [Getting started with Hertz reporting](sfmc/GETTING_STARTED.md) for the daily workflow, SFMC folder map and first troubleshooting checks.

| Location | Contents | Status |
|---|---|---|
| [`sfmc/cloudpages/`](sfmc/cloudpages/) | Overview, Campaigns, Database, Audience Health and Engagement | Standalone RC2 pages with a gateway placeholder |
| [`sfmc/ga4/`](sfmc/ga4/) | Apps Script reader, controller, decimal helper and ingestion receiver | GA4 ingest and rankings source, including the December reader and backfill |
| [`sfmc/automation/`](sfmc/automation/) | GA4 promotion, campaign pages, email insights and publication | Current copies of 005, 010, 020, 060, 065, 120 and 130 |
| [`sfmc/foundation/`](sfmc/foundation/) | Daily Warehouse Refresh SQL and activity register | 19 supplied activities across 11 steps |
| [`sfmc/schemas/`](sfmc/schemas/) | Data Extension properties and field definitions | December captures with gaps marked |
| [`sfmc/monitoring/`](sfmc/monitoring/) | Reporting Health Monitor and error log schema | Daily schedule confirmed. Notification delivery to verify. |
| [`sfmc/reference/2026-10-08/`](sfmc/reference/2026-10-08/) | Earlier automation, Foundation SQL, gateway Worker and detailed reference | Dated reference; contains superseded GA4-related steps |
| [`docs/`](docs/) | Five-page static concept with generated sample figures | Earlier preview; does not represent the current live dashboard |

Read [`sfmc/README.md`](sfmc/README.md) for the page/data mapping and deployment notes, and [`sfmc/REVIEW.md`](sfmc/REVIEW.md) for comparison findings and remaining source gaps.

## Maintaining the source

1. Compare fresh exports using the [release guide](sfmc/RELEASING.md). Keep originals and deployment values outside Git.
2. Use the [source map](sfmc/CLOUDPAGES.md) to edit the relevant file under `sfmc/src/`. Rebuild with `node scripts/build-pages.mjs` and refresh the sample check with `node scripts/make-preview-check.mjs`.
3. Run `node scripts/check-sources.mjs` to check the repository and five views. Review the generated diff.
4. Apply private configuration in an untracked copy only. Confirm approval and the rollback version before publishing through SFMC. Nothing in the build contacts SFMC.

## Static preview

Open `docs/index.html` locally, or use GitHub Pages with `main` and `/docs`. Its shared CSS and JavaScript remain under `docs/assets/`. The preview includes an Automations concept page that is outside the five reporting views. Its sample provider, simulated delays and figures must not be used in production.
