# Release record | 2026.12.13-rc2

**13 December 2026 · All five pages reported published. Source comparison and Campaigns rankings remain open.**

The publisher reviewed the dashboard figures and confirmed the Overview export. The matching Overview captures and browser source support that check. The release files still carry the RC2 identifier and their original generated hashes. No further SFMC publication is needed for these release tools.

| Check | Evidence |
| --- | --- |
| Reader diagnostic | The first version failed in SFMC Preview. The [v2 diagnostic](../checks/Hertz-Reader-Checks.txt) returned one PASS per view in Preview. It uses sample rows. |
| Production sources | Awaiting five fresh editor exports compared with `--release`. The earlier Campaigns backup matched a previous full-export build. Keep that private original for rollback. |
| Campaigns rankings | The previous page reported unavailable rankings before the scheduled rankings refresh. Verify both lists and a daily detail after publication of the matching snapshot. Timing is a possible cause. |
| Remaining functional checks | Record the results for the [view-specific checks](#release-inventory) and direct access privately. The local tests cannot establish live results. |

Follow the [release procedure](RELEASING.md) to finish verification or restore a page.

## Changes since RC1

The browser changes below apply to all five views unless a view is named. Each generated page is still self-contained. Comparing the five SSJS blocks with RC1 showed only the release identifier changing in a comment. The AMPscript conditions, query parameters, data extensions and refresh activities are unchanged.

| Finding | Change | Check |
| --- | --- | --- |
| CSV creation failed where the browser lacked `String.replaceAll`. RC1 had extended this issue to Engagement. | The shared CSV formatter uses a global quote replacement. | Compare CSV bytes, quoted fields, negative numbers and text beginning with a formula character. |
| Closing a dialogue could strand keyboard focus on the hidden close button. | The shared dialogue helper restores the opener when native focus return fails. It leaves a later user selection alone. | Open definitions, a campaign or a ranking and close it. Verify focus returns. |
| Overview and Database could report resize observer warnings while redrawing a chart. | Defer resize work to one animation frame. Cancel any queued redraw when a selection changes. | Change the chart metric or population during resizing. Check the latest selection remains on screen. |
| Long filter labels and large figures could be cut off on small screens. Two action links could touch in older browsers. | Let the filters wrap, give longer options more space and stack headline cards on the smallest screens. Keep the navigation and report actions separated. | Compare the largest headline figures, Database population and Engagement market labels at phone and tablet widths. |

## Evidence from 13 December

- The five pages loaded at 22 widths from 320 to 1,920 CSS pixels in an offline Chromium 83 engine (Qt WebEngine). All 110 page and width combinations passed. They covered control labels, card widths, navigation, dialogue focus, page exports and view-specific interactions. The test intercepted download attempts and simulated later pages locally.
- Across Campaigns and Audience Health, a redirect, a sign-in response, malformed JSON, a changed run, a truncated response and cancellation each withheld the file and cleared the previous link. A fresh export then worked. Separate tests parsed the CSV contents.
- The supplied 12 December figures were replayed locally for the all-market, all-audience, all-stage YTD selection through 11 December. Overview reproduced the four headline cards, seven monthly CTR values and five gaps. Other sample values were synthetic. This checks presentation of the supplied totals. Historical coverage still depends on the underlying reports.
- Against the reviewed pre-refactor pages, 1,521 additional selections produced identical report data and lookup sequences. Overview and Campaigns each covered 351 selections, Database 585, Audience Health 117 and Engagement 117. The Campaigns test also confirmed 351 distinct GA4 ranking keys.
- All five server blocks passed an ECMAScript 3 syntax check. All five browser scripts passed an ECMAScript 2020 syntax check. V8 and JavaScriptCore agreed on 40 simulated page cases. The v2 generator checks five reader results, five isolated read failures and five failed assertions. The v2 file matches the diagnostic used in SFMC Preview byte for byte.
- The packaged Node tests cover the lookup and data comparisons, browser logic with simulated elements, and CSV content. The rendering and second-engine runs were separate local checks. These simulations cannot confirm native SFMC functions, AMPscript, routed access or real downloads.

## Baseline

The reviewed inputs were the four December working files plus the supplied Engagement export. The November main snapshot and the December backup each have four pages. None of the four shared files matched the later working copies after gateway-value replacement. Both older snapshots matched their own hashes.

The [input record](releases/2026-12-12.json) identifies each original upload, review input and available repository hash. The [output manifest](cloudpages/snapshot.json) identifies this generated release. A hash verifies file contents. Live status must come from fresh SFMC exports and the release record.

## Release inventory

| View | Route | Generated file | Acceptance check |
| --- | --- | --- | --- |
| Overview | `/` | `reporting-dashboard-index.html` | Compare a send cohort, a missing month, the three insight panels and detail dialogue. |
| Campaigns | `/campaigns` | `reporting-dashboard-campaigns.html` | Compare a send with GA4, open ranking detail and reconcile the 37-column full CSV. |
| Database | `/database` | `reporting-dashboard-database.html` | Switch Stored and Marketable and verify the member split, tiers, chart and CSV. |
| Audience Health | `/audience-health` | `reporting-dashboard-audience-health.html` | Export several pages and verify one TOTAL row and reconciled source counts. |
| Engagement | `/engagement` | `reporting-dashboard-engagement.html` | Toggle overlapping signals, check the hash and compare an uncovered market with a covered one. |

## Regression checks

| Test | Result |
| --- | --- |
| Initial extraction before editing | Five of five sanitised pages reassembled byte for byte |
| Final generation | A clean rebuild reproduced all five outputs and the manifest. Ten JavaScript blocks parsed. Missing, extra and duplicate inventory cases were rejected. |
| Simulated gateway | 15 of 15 cases passed. Missing and incorrect headers triggered zero native reads. |
| Comparison with the reviewed inputs | 95 matching read traces and payloads. 83 successful displays compared through a simulated DOM, including relevant CSV bytes, links and detail output. The other cases covered unavailable reports. |
| Overview | 24 cases passed. All 50 valid groups remained available with one correctly scoped attempt per case. |
| Database and trends | Missing dates, zero values, duplicate dates, population switching and failed composition checks passed. |
| Engagement | 525 signal comparisons passed, plus missing snapshot, uncovered markets and inconsistent rollups. |
| Campaigns and Audience Health | 16 CSVs parsed, up to 1,001 records. All 13 interrupted or inconsistent exports withheld the file. |
| Local rebuild test | In a disposable copy, a card label change affected only Overview and kept the CSV identical. Reverting restored all five hashes. An unexpected direct output edit stopped a subsequent rebuild. |

All views use the signed-amount handling from Campaigns. Text beginning with a spreadsheet formula marker or a leading tab or line break is protected. Engagement filters retain their original market and audience options. Unexpected browser errors use a generic message.
