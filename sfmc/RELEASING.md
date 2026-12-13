# Releasing reporting CloudPages

Git stores the editable source and the generated HTML with placeholders. SFMC serves each published page independently. A Git change alone does not deploy a page.

## Verify an existing publication

Use the commit that was deployed. You do not need to rebuild or republish to run this comparison. Use Node.js 22 or later at the repository root.

1. Save the full source of each of the five SFMC editors as UTF-8 HTML in a new private directory outside Git. Preserve whitespace and line endings. Keep earlier backups separately. Browser page source omits the server code.
2. Run the following commands, replacing the example directory with the folder containing the exports.

```sh
node scripts/check-sources.mjs
node scripts/compare-exports.mjs --release "/path/to/private-exports"
```

3. Expect five `MATCH | generated release` lines and a final PASS. The second command removes the gateway value in memory and compares the rest byte for byte. It checks the value's format only. A source match cannot establish which version SFMC serves or whether the key works.
4. If a line says CHECK, preserve the original. Check the view, duplicate files, release ID, whitespace and local changes. Without `--release`, the script also recognises historical input files as matches. Use that mode only to investigate.
5. Confirm access and the relevant functions below. Keep the result with the private release record. Never attach editor exports to GitHub.

## Prepare a change

- Start a branch from the last verified source revision. Save the previous editor sources privately and compare them against that revision before changing anything.
- Edit the files in the [source map](CLOUDPAGES.md). Set the release identifier in `sfmc/src/config.json` when preparing a release. This updates the header in all five pages.
- Run these commands from the root. No dependencies need installing.

```sh
node scripts/build-pages.mjs
node scripts/make-preview-check.mjs
node scripts/check-sources.mjs
node tests/release-exports.mjs
git diff --check
git status --short
```

Review the source, generated HTML, [manifest](cloudpages/snapshot.json) and diagnostic together. Include any new files intentionally. Retain the previous revision for recovery. If the builder reports a direct edit, preserve it privately and reconcile it in the editable source before rebuilding.

For a reader change, paste the [sample diagnostic](../checks/Hertz-Reader-Checks.txt) into an unpublished blank CloudPage and select **Preview**. Expect one PASS for each view. Stop on a CHECK, a missing view or a generic preview error. Leave this diagnostic unpublished. It has no live adapter and does not check the separate GA4 feed.

## Publish and check one page at a time

1. In a private copy outside the repository, restore the approved gateway value in place of the single placeholder. Keep the repository copy unchanged.
2. In **CloudPages / Jarrang / Reporting Dashboard**, confirm the existing asset and URL. Replace its full source and save. Direct preview can show **Access denied** because the gateway header is absent. A generic scripting error needs investigation before publication.
3. Publish the approved copy to that same asset. Reload through the protected gateway. Confirm direct unauthorised access remains denied. Compare the same report refresh, filters, dates and population with the previous view. Check the export and one changed filter.
4. Complete the checks for that page below. If the report refreshed during comparison, establish a new comparison using the same run. After the final page, repeat the five-source check above.

| View | What to verify |
| --- | --- |
| Overview | Match the headline numbers and stage totals. Check a real zero, a gap, the insight panels and the summary export. |
| Campaigns | Open a send and export all pages. Check the selected job count, unique JobIDs and 37 columns. Check EU Emails and All Emails separately and open a daily ranking chart. |
| Database | Change Stored to Marketable. Confirm the split, tier counts, chart and CSV follow the selection. |
| Audience Health | Export multiple pages. Confirm one TOTAL row and reconcile the source counts. |
| Engagement | Select overlapping signals and reload. Confirm the selection persists and the headline counts each person once. Check an uncovered market. |

The rankings refresh runs separately from the dashboard. If rankings are unavailable, compare the end date in the latest successful `refreshGa4CampaignRankings` publication with the selected report's data-through date. Check the matching snapshot and filters in `RPT_GA4_CampaignRankings`. Send-level GA4 values alone do not verify this feed.

## Recover and record

If a page regresses, stop further publication. Restore that page from its verified private backup at the same URL. Repeat the access check, the failing selection and an unaffected selection. Compare with the restored revision. Restoring a CloudPage leaves the data refresh unchanged.

Keep the release ID, Git commit, asset, previous revision or private backup reference, date, publisher, reviewer, report run, tests, exceptions and rollback outcome in the private release record. Record mixed versions per page until all match. Keep credentials and client data out of Git.
