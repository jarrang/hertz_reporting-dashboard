# Maintaining Hertz reporting

There are five independent SFMC pages. Each contains everything it needs at request time. The local build combines the shared files and the code for one view into one HTML file. It makes no requests, writes no data extensions and needs no access to SFMC.

See the [release procedure](RELEASING.md) and [RC2 test record](RELEASE.md).

## Make a change

Use Node.js 22 or later from the project root. The checks here ran on Node 24. No package installation is needed.

1. Run `node scripts/check-pages.mjs` on the starting copy. If the files differ from the recorded version, preserve the current work and reconcile it first.
2. Edit the relevant file under `sfmc/src/`. For a page change start in `pages/<view>/`. For a behaviour shared across pages, find its file in `shared/`.
3. Run `node scripts/build-pages.mjs`, `node scripts/make-preview-check.mjs` and `node scripts/check-pages.mjs` in that order. Review the source diff first, then the generated HTML and manifest. A shared change can affect several pages. Files are rebuilt locally. Nothing is published.
4. In the complete repository, `node scripts/check-sources.mjs` includes the page checks and covers the surrounding assets. Run `node tests/release-exports.mjs` to test the source comparison.
5. Keep the editable source, corresponding outputs, manifest and test changes together in version control. Update the release ID in `sfmc/src/config.json` once when preparing a new release. It appears in every generated header, so a release ID change affects all five outputs.

The generated files are under `sfmc/cloudpages/`. Direct edits here will be lost on a later build unless brought back into the source. The builder checks the previous manifest and stops before overwriting unexpected edits.

## Find the file

Paths in this table are relative to `sfmc/src/`.

| What needs changing | First file to open |
| --- | --- |
| Page heading, controls or static labels | `pages/<view>/body.html` |
| A card, chart or table | `pages/<view>/render.js` |
| Startup or event binding | `pages/<view>/init.js` |
| A field read from a prepared row | `pages/<view>/reader.js` followed by its shared server helper |
| Column names, order and values | `pages/<view>/export.js` |
| Metric definitions | `pages/<view>/definitions.html` and `shared/definitions/`. Engagement keeps its dialogue in `body.html`. |
| Campaign rankings and daily detail | `pages/campaigns/rankings.js` and `pages/campaigns/render.js` |
| Email rates, shared campaign details, email CSV metric labels | `shared/browser/send-detail.js` |
| Dialogue opening, keyboard focus and close behaviour | `shared/browser/dialog.js` |
| Missing dates and chart lines | `shared/browser/calendar.js` for Overview and Database |
| Export all | `shared/browser/paged-export.js`. The page owns its columns and the shared code verifies the complete result. |
| Spreadsheet text protection, quoting and signed numbers | `shared/browser/csv.js` |
| Colours, responsive layout, page-specific overrides | `shared/styles/dashboard.css`, then the view's optional `styles.css` |
| Navigation, DE names, markets, coverage or tiers | `config.json` and `shared/sidebar.html` |
| Overall document, JSON block and AMPscript conditions | `shell.html` |
| Assembly order and files used on each page | `scripts/build-pages.mjs` at the project root |

### Example for a card label

Open `pages/overview/render.js`. In `overview()`, the four calls inside `html('kpis', ...)` supply the visible card labels. Edit the first argument of the relevant call. The chart selector and CSV headings have their own definitions. For a card-only change, just the Overview HTML and its manifest hash should change in the generated files.

## Trace one request

**Before HTML is returned**

AMPscript sets the initial access state. `shared/server/access.js` checks the gateway request. `adapter.js` supplies native SFMC functions to `loadHertzReport`. The shared code selects the latest READY run and validates the selected period. The page reader then maps only the records needed by that view. The separate Campaigns rankings step runs only after the main payload succeeds.

The server files are ordered sections of the same SSJS block. The build recipe places reader fragments inside `loadHertzReport(adapter, config, page, authorised)`. The shared fragments supply `read`, `choice`, `runID` and `periods`. Four pages use `report-period.js` for the initial payload, scope builder and selected period. Engagement has stricter date and rollup requirements and builds its own payload. Keep server code compatible with the existing SFMC runtime. Use `var`, ordinary functions and loops. Keep browser APIs out of this block.

**At the boundary**

`serialise.js` escapes the data before AMPscript inserts it into `script#report-data`. Keep the HTML guard and escaping in place. Never include credentials or diagnostic traces in the payload.

**In the browser**

The page's `init()` wires up its controls and calls its renderer. The browser can use modern JavaScript. Display values from the payload through `textContent` or `escapeHTML`. Each page has one active renderer. Numeric zero, a missing value and an empty result have different meanings.

## Reporting rules worth preserving

- Activity 030 owns BAU eligibility, including the test-folder exclusion. Keep small sends from other folders. Compare send cohorts by send date and calculate click-through rate from total unique clicks divided by total delivered.
- Activity 065 supplies up to five click leaders, two send-stage rows and five revenue slots. The thirteenth row budget allows overflow detection. Empty revenue slots are valid at the end. A failed optional panel leaves valid siblings visible.
- Campaigns and Audience Health use pages of 25. The server can ask for 26 rows to detect overflow. A whole export must keep the same run, filters and dates throughout. Campaigns checks JobID. Audience Health checks the source system and code together, and reconciles the overall subscriber total.
- Campaign GA4 values use the session manual campaign name. The independent rankings use Session campaign. An unavailable or shared match leaves withheld fields blank. Only signed numeric amounts are treated as numbers. Text that looks like a spreadsheet formula stays protected.
- Database member counts on the stored row describe the stored population. The marketable split has its own validation. Never substitute stored counts when it fails.
- Engagement uses the 32 mutually exclusive counts from activity 115. The selected signal bits are 1 for opens, 2 for clicks, 4 for rentals and 8 for upcoming reservations. Matching uses OR. A person with both signals counts once in the headline. Keep the ten covered markets separate from the full market selector.
