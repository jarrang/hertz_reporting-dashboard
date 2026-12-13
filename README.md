# Hertz EMEA reporting dashboard

The dashboard has five SFMC CloudPages. Each page reads prepared reporting data and runs independently. **Edit the files in [sfmc/src](sfmc/src/)** and build the standalone HTML locally. SFMC publication is a separate step.

## Start here

| Task | Guide |
| --- | --- |
| Trace a figure or investigate a failed refresh | [Daily schedule, SFMC folders and troubleshooting](sfmc/GETTING_STARTED.md) |
| Change a card, filter, chart, reader or CSV | [CloudPage source map](sfmc/CLOUDPAGES.md) |
| Test, publish or restore a page | [Release procedure](sfmc/RELEASING.md) |
| Check the status of the 13 December build | [RC2 release record](sfmc/RELEASE.md) |
| Find the data extensions for a view | [Pages and prepared data](sfmc/README.md#pages-and-prepared-data) |

## Run the local checks

Use Node.js 22 or later at the repository root. No package installation or credentials are required.

```sh
node scripts/check-sources.mjs
node tests/release-exports.mjs
```

After editing [shared code](sfmc/src/shared/) or [an individual view](sfmc/src/pages/), run the build and review the changes.

```sh
node scripts/build-pages.mjs
node scripts/make-preview-check.mjs
node scripts/check-sources.mjs
git status --short
```

The build writes the [five HTML files and manifest](sfmc/cloudpages/). The [sample reader check](checks/Hertz-Reader-Checks.txt) is for an unpublished SFMC Preview. Local tests use sample data. See the [release procedure](sfmc/RELEASING.md) for live checks.

**Keep editor exports, private deployment copies, credentials and client data outside Git.** The generated pages contain a placeholder for the gateway key.

## Reporting dependencies

| Location | Contents |
| --- | --- |
| [Warehouse](sfmc/foundation/) | SQL and activity order for the Daily Warehouse Refresh |
| [Dashboard automation](sfmc/automation/) | Captured activities, targets and gaps in the refresh sequence |
| [GA4](sfmc/ga4/) | Apps Script, ingestion, rankings and the two SFMC receivers |
| [Data extension schemas](sfmc/schemas/) | Field definitions and settings that still need verification |
| [Monitoring](sfmc/monitoring/) | Reporting Health Monitor and error log. Check Engagement separately. |

## Historical material

The [static preview](docs/) uses sample figures and an earlier page structure. The [October reference](sfmc/reference/2026-10-08/) and [November review](sfmc/REVIEW.md) describe earlier versions. Check the [current source notes](sfmc/README.md) before restoring any activity.
