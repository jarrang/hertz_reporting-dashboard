# Historical review | 4 November 2026

> This review covers the four pages available in November. The [current source map](CLOUDPAGES.md) covers all five views. Use the [release procedure](RELEASING.md) for changes and the [schema register](schemas/README.md) for later data extension captures.

The GitHub main-branch README, preview HTML/CSS/JavaScript and empty `sfmc/README.md` match the supplied repository ZIP. They contain the original sample-data concept, not the deployed SFMC implementation. The additional October package supplies the missing production references.

## Changes included

| Area | Original repository | Reconciled source |
|---|---|---|
| Production pages | Absent | Four latest CloudPage exports under `sfmc/cloudpages/` |
| Data access | Synthetic browser sample provider | Native prepared-DE reads, latest `READY` run, `ui_v2` |
| Navigation | Five preview views, including Automations | Four production views through the reporting gateway |
| Markets / pagination | Ten sample markets / ten-row pages | Twelve live markets including CZ/SK / 25-row prepared pages |
| Overview | Preview calculations | Prepared click and revenue rankings, stage comparison and GA4 campaign details |
| Campaigns | Sample details | Prepared campaigns, GA4 metrics and matching status |
| Database | Original sample view | Stored/Marketable toggle and prepared marketable composition |
| Audience Health | Original sample view | Latest export matches the October page after key normalisation |
| Security | Future-build guidance | Existing server-side guard retained; private values replaced with placeholders |
| GA4 ingestion | Absent | Completed MVP controller, reader/helper, receiver and promotion query |
| GA4 dashboard activities | Absent | Live 060 campaign mapping, 065 insight preparation and 120 publication checks |

The four production exports were preserved without refactoring. Styles and shared-looking functions differ across pages; combining them could undo live changes. `docs/` remains the earlier concept, with its status made explicit in the root README.

## Source gaps

The three activity gaps are closed: Rob supplied the live 060, 065 and 120 sources, now under `automation/`. Their older October versions remain historical reference only. Current 065 and 120 agree with Overview's `MIN(5, CampaignCount) + 7` insight rows per scope: up to five click-ranked sends, two stage rows and five revenue slots. Revenue ordering is purchase revenue, transactions and JobID, all descending. Only MATCHED/PARTIAL campaigns with positive revenue enter that ranking. Empty revenue slots follow populated ones.

1. **Current UI DE definitions:** the current readers require GA4 fields in both `RPT_UI_Campaign` and `RPT_UI_EmailInsight`. The historical schema documentation does not establish their current field types, keys or nullability.
2. **Other live configuration:** remaining automation activities, Cloudflare Worker/Access settings and Apps Script settings have not been independently re-exported for this review. November GA4 source reflects the completed solution discussed with Rob; October references are not proof of current deployment.

The consolidation preserves the supplied live pages and known GA4 implementation. A full restore of the entire reporting system still requires the missing exports above.

## Validation

- Compared GitHub blob SHAs with the supplied repository for the README and preview files.
- Compared each production page with its supplied export, allowing only the private gateway key substitution.
- Checked JavaScript syntax and exercised access gating with missing, incorrect and matching headers using mocked native functions.
- Reviewed the live 060/065 projections against the page readers, and the 065 revenue-slot contract against 120 and Overview. The publisher's maximum insight read is 1,405 rows per period with the current 117 scopes.
- Checked that repository source contains none of the gateway key values from the supplied exports or October package.
- Kept preview files unchanged. No SFMC, Apps Script or Cloudflare deployment was performed.

Run `node scripts/check-sources.mjs` for repeatable source checks. These are not evidence of a successful native SFMC refresh.
