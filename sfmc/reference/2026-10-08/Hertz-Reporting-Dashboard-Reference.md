> Historical reference from the October package. See [the current source guide](../../README.md) before using it. Deployment statements and inline source below describe that package, not a fresh export of the live automation.

# Hertz EMEA reporting dashboard

Reference package - updated 8 October 2026 - definition `ui_v2`

This package records the four supplied CloudPages and the Daily Dashboard Refresh automation, including the agreed CZ/SK changes and new cleanup step. CloudPage changes comprise the server market list, display labels, market-row limit and a Last refreshed timestamp displayed in UK time. On 8 October 2026 Rob supplied an updated index with market-code ordering; both the server markets array and browser MARKETS object now match it across all four pages. Last refreshed is the sole timestamp label in each page header, following Rob's preference. The current package also contains the agreed UI improvements and prepared email insights: new step 065, extended publication validation in 120 and coordinated insight cleanup in 130.

This package records the supplied source and the observed cleanup investigation. Cleanup initially failed with a zero DeleteData result on the oldest run's Y2026 email partition. Step 130 now uses single-RunID deletion filters, verifies that no payload rows remain, and retains exception logging. After deploying this revision and running step 130 alone, Rob reported RPT_UI_Run reducing from 11 to eight records, consistent with three obsolete runs completing cleanup. This does not independently confirm deployment of every CZ/SK change or the outcome of a complete daily refresh.

## Package contents

- `cloudpages/`: four complete HTML CloudPages.
- `automation/`: ten SQL Query activities, four SSJS Script activities and two read-only insight diagnostics.
- `EMAIL-INSIGHTS-SETUP.md`: deployment order, the new DE schema, expected row counts and checks for this update.
- `foundation/`: relevant Foundation 5.5-5.7 SQL, source diagnostic, one-off CZ/SK acquisition backfill and instructions.
- This reference: workflow, configuration, the seven observed UI DE schemas plus the new EmailInsight schema, maintenance behaviour and complete activity code.
- `SECURITY-SETUP.md`: rollout steps, route mapping and security acceptance checks.
- `security/worker-reporting-gateway.js`: the complete fixed four-route Cloudflare Worker.
- `checksums.sha256`: hashes of the packaged source and reference files.

## CloudPages

| File | SFMC origin URL | View |
|---|---|---|
| `cloudpages/reporting-dashboard-index.html` | https://pub.emails.hertz.com/reporting-dashboard-index | overview |
| `cloudpages/reporting-dashboard-campaigns.html` | https://pub.emails.hertz.com/reporting-dashboard-campaigns | campaigns |
| `cloudpages/reporting-dashboard-database.html` | https://pub.emails.hertz.com/reporting-dashboard-database | database |
| `cloudpages/reporting-dashboard-audience-health.html` | https://pub.emails.hertz.com/reporting-dashboard-audience-health | audience-health |

Each page contains its own configuration, server-side reader, browser-side display labels, styling and UI code. No separate config, authentication or data-access CloudPage was supplied for this export.

**Gateway security source is now included.** Each page defaults `@hertzReportingAuthorised` to 0 and verifies a private `X-Jarrang-Report-Key` header in SSJS before any report lookup. Only authorised requests output report HTML/JSON. Insert a separate private production key locally in all four pages and in the Worker Secret before publishing. Missing, malformed and incorrect keys deny access. Rob verified the equivalent overview pilot and filter flow through Cloudflare, including wrong-key denial and restored-key success. Full four-page rollout and acceptance checks are still pending. See [SECURITY-SETUP.md](SECURITY-SETUP.md) and `security/worker-reporting-gateway.js`.

The reader selects the latest `READY` run for `HERTZ_EMEA`, ordered by `CompletedAt DESC, RunID DESC`, and requires `DefinitionVersion = ui_v2`. All prepared data reads use that RunID. Missing required totals or inconsistent page counts cause the report to be unavailable; they are not silently presented as valid zero data.

Server-side market validation and browser labels now include `CZ` (Czechia) and `SK` (Slovakia). The database reader sets `marketLimit = config.markets.length - 1`, excluding `ALL`; with the current configuration the market budget is 12. It reads one extra row to detect a budget violation. These changes are applied to the shared function in all four pages. The market-code order matches Rob's supplied index: ALL, BE, CZ, DE, ES, FR, GB, IT, LU, NL, NO, SE, SK. UNKNOWN remains last in the browser label mapping and is excluded from the market selector. Display labels remain unchanged; this is ordering by code, not sorting country labels.

### Dropdown arrow spacing

On 8 October 2026, Rob requested space between the dropdown arrow and its border. All four pages now use a small embedded SVG chevron positioned 12px from the right edge with 36px of right padding for text. CSS appearance:none replaces only the browser arrow styling; the underlying native select, labels, option list, keyboard interaction and focus styles remain. The metric selector's padding shorthand includes the same right clearance. A forced-colors media rule restores the system arrow for high-contrast display. There is no added JavaScript, markup, external icon request or dependency.

### Branded open dropdown menus

On 8 October 2026, all four pages gained CSS-only open-menu styling. Browsers supporting both appearance:base-select and select::picker(select) receive white menus with an 8px radius, grey border, subtle shadow and padded options. Hover and keyboard focus use pale yellow; the selected option uses Hertz yellow with black text. The selected checkmark is retained and keyboard focus receives a teal outline. The browser's picker icon is hidden in this enhancement to avoid doubling the existing embedded chevron.

The rules are guarded by @supports and limited to forced-colors:none. Unsupported browsers retain their existing native open menus; forced-colours mode retains system styling and its native arrow. Existing select elements, labels, option values, market ordering and change handlers are unchanged. No JavaScript, external stylesheet or dropdown library is added. Supported browsers render the enhanced picker inside the browser rather than the platform's mobile picker. Visual and keyboard checks on the published CloudPages remain to be completed; local verification confirmed changes are confined to CSS.

### Campaign popup title wrapping

On 8 October 2026, Rob's published-page screenshot showed an underscore-separated campaign name overflowing the popup header and pushing content out of view. The shared dialog heading now has flex:1 and min-width:0 so it can shrink beside the close button. White-space:normal and overflow-wrap:anywhere allow long names to wrap without truncating their full value; line-height:1.35 keeps multiple lines readable. The existing mobile font size and fixed-size close button are retained. This CSS change is applied consistently to all four pages. Dialog markup, native modal behaviour, campaign metrics, JavaScript and server-side data retrieval are unchanged. Source comparison confirmed the page edits are confined to the heading CSS; rendered browser verification remains pending.

### Campaign performance popup

On 8 October 2026, Rob approved a fuller campaign popup matching the dashboard's existing design. The compact header now reads Campaign performance. The full campaign name appears in a wrapping monospace block in the body, followed by the send date and market, audience and send-stage badges. Three summary cards reuse the existing KPI helper: Sends, Open rate and Click through rate. All 14 original metrics remain in semantic definition lists under Delivery, Engagement, and Unsubscribes & complaints. Delivery and Engagement sit side by side on wider screens; the final section spans both columns. At 600px and below, cards and metric groups stack in one column.

The open native dialog is a flex column with a separately scrolling body, leaving its header and close button visible. Escape, modal focus behaviour, the labelled close button and existing close handler remain native or unchanged. Metric-definition content continues to use the same dialog and scrolling body. All data-derived text is HTML-escaped. Existing counts, rate formulas and zero-denominator N/A handling are reused, with no new data requests, libraries or event listeners. The change is applied to all four CloudPages. Local verification covers syntax, preserved metrics, representative count/rate output, long and unsafe names, and zero/missing values. Browser visual and keyboard verification on the published pages is still pending.

### Prepared insights and loaded-data improvements

The overview reads one compact RPT_UI_EmailInsight dataset prepared by 065, using RunID, PeriodKey and ScopeKey. It contains up to five ranked sends plus two stage-total rows. Ranking is calculated in the automation with UniqueClicks DESC, Delivered DESC and JobID DESC. Stage totals come from RPT_UI_EmailPeriod and respect the selected period, market and audience; both PNT and RM remain visible regardless of the overview stage filter. The reader orders only this small prepared set by SortOrder. It requests eight rows as an overflow guard, expects at most seven, and validates rank positions, row types and stage keys. It performs no request-time campaign ranking, stage-total lookups, source aggregation or fallback to another run. Missing insights leave the two optional panels unavailable while the core report remains usable.

The campaign popup uses loaded aggregate totals for open-rate and click-through-rate differences, labelled versus this selection because that selection includes the send. Database marketable percentages, sorting and filter links use loaded market rows. Browser-generated CSV exports now include the database and displayed acquisition source page, with scope/date metadata. A freshness notice appears only when the loaded Last refreshed timestamp is over 36 hours old. These features do not add lookups or persist redundant rates.

See [EMAIL-INSIGHTS-SETUP.md](EMAIL-INSIGHTS-SETUP.md) for the new DE's full field table, the revised 14-step sequence, deployment order and diagnostics. Existing UI DE schemas and definition ui_v2 are retained. Published runs are still read consistently by RunID. Local SQL fixtures, reader simulations, UI calculation/export checks, publication failures and cleanup tests passed; native SFMC validation, activity runtime and live visual checks remain deployment checks.

### Refresh time and reporting cutoff

All four page headers now show only Last refreshed. It uses CompletedAt from the latest published READY run, rather than the schedule, current page-load time or cleanup execution time. A failed full build therefore leaves the last successful refresh timestamp visible. The former Data through/Snapshot header label has been removed. Reporting cutoff dates remain in the payload and continue to control report periods and applicable date ranges.

CompletedAt is written using Platform.Function.Now(), which returns SFMC system time: fixed UTC-6 without daylight saving adjustments. The timestamp adapter uses a fixed AMPscript FormatDate expression with separate date and time arguments: yyyy-MM-dd and HH:mm:ss. This expression was confirmed by Rob's live diagnostic. ISO assembly uses fixed string positions and punctuation checks, without regular-expression capture groups. It normalises that output into an ISO timestamp carrying the -06:00 offset. The JSON field is run.CompletedAtISO. The browser formats that instant using en-GB and the Europe/London IANA zone, including hours, minutes and GMT/BST. The existing date-only formatter is retained for reporting dates. This avoids assuming the visitor's time zone or relying on an account/user local-time setting.

The previous timestamp revision caused the published index to show REPORT_UNAVAILABLE while the earlier source loaded successfully. Its strict timestamp validation could throw inside the main reporting reader; the exact native output or exception has not been captured. The report-loading fallback revision removed the nested DateAdd/sortable-format conversion and catches all optional timestamp formatting errors. Missing, unexpected or failed timestamp output produces Last refreshed unavailable while preserving a valid report. Required reporting-data checks still apply. The index was rebuilt from Rob's supplied working version, preserving its market ordering and reader logic.

Rob's subsequent live diagnostic returned the following:

| Test | Result |
|---|---|
| Stored CompletedAt | 2026-10-07T08:02:23.193 |
| Combined date/time in the date argument | 2026-10-07 08:10:23 |
| Separate date and time arguments | 2026-10-07 08:02:23 |
| AMPscript Format with Date type | 2026-10-07 08:02:23 |

The combined pattern incorrectly changed the minutes from 02 to 10. The adapter now uses the confirmed separate-argument expression and drops fractional seconds, which are not displayed in the header. For this specific run the expected label is Last refreshed 7 Oct 2026, 15:02 BST. The diagnostic output does not establish why the earlier adapter returned a fallback, because its displayed output would satisfy the prior regular expression in standard JavaScript. Fixed-position validation removes that capture dependency without claiming a confirmed SSJS regular-expression defect.

For example, system CompletedAt 6 October 2026 at 20:20 corresponds to Last refreshed 7 Oct 2026, 03:20 BST. A DataThrough value of 5 October remains the reporting cutoff because 020 derives it from the latest STORED audience snapshot minus one day. If that source snapshot is dated 6 October when the UI automation runs on 7 October, the report coverage follows the source, while the header reflects the successful refresh date. Do not advance the cutoff merely to make it resemble the refresh date. Investigate foundation snapshot timing separately if fresher coverage is expected.

This CloudPage revision requires publishing all four updated HTML files. It requires no DE schema or automation-date changes. Local verification covers syntax, timestamp formatting errors, malformed and absent output, UK midnight rollover, GMT/BST transitions, and report payload equivalence with the working source. Platform calls are mocked locally; the separate-argument native formatting expression has been verified in Rob's diagnostic CloudPage. Rob subsequently confirmed the replacement fixed the visible refresh label. This is a reported live check, not independent verification of all four published pages.

## Configuration and scopes

| Setting | Values |
|---|---|
| DashboardKey | `HERTZ_EMEA` |
| DefinitionVersion | `ui_v2` |
| Markets | `GB`, `FR`, `DE`, `IT`, `ES`, `NL`, `BE`, `LU`, `NO`, `SE`, `CZ`, `SK`; plus filter `ALL` |
| Audience filters | `ALL`, `MEMBER`, `NON_MEMBER` |
| Send stages | `ALL`, `PNT`, `RM` |
| Tier filters | `ALL`, `RG`, `FG`, `PC`, `PL`, `NM`, `UNKNOWN` |
| Period types | `MONTH`, `QUARTER`, `YTD` |
| Areas | `EMAIL_BAU`, `AUDIENCE`, `ACQUISITION` |
| Campaign/source page size | 25 |

Scopes are exact strings, shared between SQL and the CloudPage reader:

| Area | Example |
|---|---|
| Email | `M=CZ|A=MEMBER|K=BAU|S=PNT` |
| Audience | `M=SK|A=ALL|T=ALL` |
| Acquisition | `M=CZ|A=NON_MEMBER` |

Non-members can use only `T=ALL`. Tier breakdown rows are member records even when the audience filter is `ALL`.

Job staging recognises `_EUGB_`/`_EUUK_`, `_EUFR_`, `_EUDE_`, `_EUIT_`, `_EUES_`, `_EUNL_`, `_EUBE_`, `_EULU_`, `_EUNO_`, `_EUSE_`/`_EUSV_`, `_EUCZ_` and `_EUSK_`. `_GPR_` means MEMBER, `_NON_` means NON_MEMBER. `_PNT_` and `_RM_` identify the send stage. BAU jobs must have one of those stage tokens and must not match the transactional exclusions. Unrecognised classifications become `UNKNOWN`.

The initial source filter still requires `_H_EU` in the underlying `RPT_Dim_Job.EmailName`, before classification uses the resolved Journey Activity/email name. This existing behaviour is preserved.

## Source reporting prerequisites

These sources must already exist and be refreshed by their existing foundation processes. Daily Dashboard Refresh consumes them; it does not populate them.

| Source | Fields referenced | Purpose |
|---|---|---|
| `RPT_Dim_Job` | JobID, EmailName, PickupTime, DeliveredTime, SendClassification, TriggererSendDefinitionObjectID | Job metadata |
| `RPT_Agg_JobSummary` | JobID, LastRecalculated, Sends, Delivered, Bounces, UniqueOpens, UniqueClicks, Unsubscribes, Complaints | Prepared job performance |
| `RPT_Snap_Audience` | SnapshotDate, PopulationType, MarketCode, AudienceType, MembershipTierCode, ContactCount | Stored/marketable database snapshots and reporting cutoff |
| `RPT_Agg_AudienceAcquisition` | AcquisitionDate, MarketCode, AudienceType, SourceSystem, SourceCode, SubscriberCount | Gross stored-subscriber acquisition |
| `_JourneyActivity` | JourneyActivityObjectID, ActivityName | System data view used to resolve reporting names |

Rob supplied 17 Reporting Foundation SQL activity definitions on 7 October 2026. Full foundation DE schemas remain unavailable. Rob also supplied the member/non-member prefilter and Active builders; their exact definitions are included in foundation/SOURCE-BAU-Audience-Builders.sql as evidence only. The relevant 5.5-5.7 queries and pending CZ/SK corrections are included in foundation/. Other foundation queries are not reproduced in this package. CZ/SK audience and acquisition results require the source DEs to hold those market codes correctly; extending the UI does not fix an upstream classification or missing source data.

### Foundation CZ/SK exclusion confirmed

The supplied country allowlists in Foundation 5.5 (Stored Audience) and 5.7 (Audience Acquisition) exclude CZ/SK. The included replacements add cz, cs and sk and map cs to CZ in both output and grouping, after Rob confirmed that CS is a mistake for CZ. They have not yet been confirmed deployed. The original Foundation 5.6 consumes two Active audience DEs whose supplied prefilters also exclude CZ/SK. Rob reported the direct consolidated 5.6 taking almost 30 minutes. That version is superseded by reporting-only staging: 5.6a filters ent.scheck on EMAIL_OPT_IN=1 and EMAIL_OPT_OUT=0 into RPT_Stage_MarketableCandidate; 5.6b stages candidate keys active on publication list 146 into RPT_Stage_MarketableActiveKey, preserving CUST_EMAIL_ADDR=SubscriberKey; existing 5.6 aggregates those stages into MARKETABLE snapshots. Create the two new DEs as documented in foundation/README.md and run all three queries in separate sequential steps. 5.6a also appends NULL-key seeds from the current STORED snapshot after 5.5, so final 5.6 emits zero for stored groups with no eligible records without joining the full stored source to list status. Each candidate source record still contributes at most one count; zero seeds never contribute. Stored counts do not require consent or list eligibility. No separate All Subscribers status check is present in the supplied builders, and none is added. Email metadata/summary queries have no market allowlist, so the email diagnosis remains separate.

See [foundation/README.md](foundation/README.md) for targets, external keys, source diagnostics, the one-off acquisition backfill and the order of refreshes. Earlier acquisition dates need a backfill because daily 5.7 processes only three days. Earlier audience snapshots cannot be reconstructed by rerunning a current snapshot. Rob confirmed the CS-to-CZ alias. The source check found 28,101 cz plus 207 cs records (28,308 combined Czech), and 10,478 sk records. Neither original Active source contained CZ/CS/SK records; their supplied prefilters confirm why. The staged marketable process no longer depends on these sending DEs. Its three-query logic passed local rule-fixture validation. On 8 October 2026 Rob confirmed that the automation worked as intended following the staged revision. Individual activity durations and detailed count reconciliation were not supplied. The superseded direct query has a reported runtime approaching 30 minutes; final completion status is unknown. The sending audience definitions remain unchanged.

## Data extension setup

Use the eight UI DE names exactly as listed. The seven original DE schemas below are observed; the new RPT_UI_EmailInsight schema is specified in [EMAIL-INSIGHTS-SETUP.md](EMAIL-INSIGHTS-SETUP.md). These are reporting DEs with no send relationship required. Run all activities in the same reporting business unit used by the CloudPages. Script and CloudPage configuration uses DE names; keep those names consistent when reproducing the setup.

Field names, data types, lengths, primary-key selections, nullable flags, external keys and folders below reproduce the supplied schemas and seven properties screenshots captured on 7 October 2026. These are observed settings. All seven DEs show Type Standard, Used for sending No and Used for testing No. Default Value cells are blank in the screenshots; no additional defaults are assumed. Do not change primary keys as part of the CZ/SK update.

**Configuration discrepancy to check:** the RPT_UI_Period screenshot shows Nullable unchecked for every field, but script 020 explicitly supplies NULL for PriorPeriodKey, PriorStart, PriorEndExclusive, OpeningSnapshotDate and, outside AUDIENCE rows, ClosingSnapshotDate. Check these five optional fields in Edit Fields and align their nullability with the script before reproducing the setup. The table records the screenshot as supplied, rather than silently substituting recommended settings. Existing records do not establish how the platform has handled those NULL inputs. No live DE or activity has been modified by this export.

| DE | Confirmed primary key | Maintenance |
|---|---|---|
| `RPT_UI_Run` | RunID | Native inserts/updates; cleanup after publication |
| `RPT_UI_Period` | RunID + Area + PeriodKey | Run-based rows; coordinated cleanup after publication |
| `RPT_UI_EmailPeriod` | RunID + PeriodKey + ScopeKey + RowKey | Run-based rows; coordinated cleanup after publication |
| `RPT_UI_AcquisitionPeriod` | RunID + PeriodKey + ScopeKey + RowKey | Run-based rows; coordinated cleanup after publication |
| `RPT_UI_AudiencePeriod` | RunID + PeriodKey + ScopeKey + RowKey | Run-based rows; coordinated cleanup after publication |
| `RPT_UI_Campaign` | RunID + PeriodKey + ScopeKey + JobID | Run-based rows; coordinated cleanup after publication |
| `RPT_UI_EmailInsight` | RunID + PeriodKey + ScopeKey + RowKey | New prepared insight rows; coordinated cleanup after publication |
| `RPT_UI_JobStage` | JobID | Overwrite each refresh (030) |

Keep built-in retention off on the seven run-based UI DEs so step 130 controls cleanup together. The supplied screenshots do not show the Manage Policies settings, so current retention policies remain unconfirmed. `RPT_UI_JobStage` is replaced by query 030 and is not touched by step 130. Do not apply the UI cleanup policy to foundation snapshots or campaign history.

### Confirmed DE locations and identifiers

All folders below sit under `Data Extensions/Jarrang/Reporting/Dashboard`. Record counts are the screenshot values, not live counts or confirmation that cleanup has completed.

| DE | External key | Folder | Screenshot record count |
|---|---|---|---|
| `RPT_UI_Run` | `5CB2A14B-E8C2-4922-8BC5-D97C4A309057` | Control | 11 |
| `RPT_UI_Period` | `D8223417-8961-4A86-9352-0EA993D5B0B1` | Control | 99 |
| `RPT_UI_EmailPeriod` | `2BF236F7-8542-458F-9B82-8E99E5BBA1CB` | Published | 31,779 |
| `RPT_UI_AcquisitionPeriod` | `E2F3E770-E43B-471F-8B5D-FA571AF038B5` | Published | 4,862 |
| `RPT_UI_AudiencePeriod` | `11D472A7-4C71-4405-B838-20CC5674C451` | Published | 22,011 |
| `RPT_UI_Campaign` | `6EA2D635-2925-46B3-B899-E6686E8C6A66` | Published | 78,590 |
| `RPT_UI_JobStage` | `F114C730-8B48-4600-A5EF-31F810CEB791` | Working | 3,283 |

### RPT_UI_Run

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| RunID | Text | 36 | Yes | No | - |
| DashboardKey | Text | 20 | No | No | - |
| Status | Text | 12 | No | No | - |
| StartedAt | Date | - | No | No | - |
| CompletedAt | Date | - | No | Yes | Written NULL / may be NULL |
| DefinitionVersion | Text | 20 | No | No | - |
| ErrorSummary | Text | 4000 | No | Yes | Written NULL / may be NULL |

Statuses used: `BUILDING`, `READY`, `FAILED`, `PURGING`, `FAILED_CLEAN`. The longest is `FAILED_CLEAN` (12 characters), which fits the supplied Status field.

### RPT_UI_Period

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| RunID | Text | 36 | Yes | No | - |
| Area | Text | 20 | Yes | No | - |
| PeriodKey | Text | 32 | Yes | No | - |
| PeriodType | Text | 8 | No | No | - |
| PeriodStart | Date | - | No | No | - |
| PeriodEndExclusive | Date | - | No | No | - |
| PriorPeriodKey | Text | 32 | No | No | Written NULL / may be NULL |
| PriorStart | Date | - | No | No | Written NULL / may be NULL |
| PriorEndExclusive | Date | - | No | No | Written NULL / may be NULL |
| DataThrough | Date | - | No | No | - |
| CoverageStatus | Text | 12 | No | No | - |
| ComparisonReady | Boolean | - | No | No | - |
| OpeningSnapshotDate | Date | - | No | No | Written NULL / may be NULL |
| ClosingSnapshotDate | Date | - | No | No | Written NULL / may be NULL |
| DefinitionVersion | Text | 20 | No | No | - |
| ReasonCode | Text | 40 | No | No | - |

### RPT_UI_EmailPeriod

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| RunID | Text | 36 | Yes | No | - |
| PeriodKey | Text | 36 | Yes | No | - |
| ScopeKey | Text | 100 | Yes | No | - |
| RowKey | Text | 32 | Yes | No | - |
| RowType | Text | 50 | No | No | - |
| BucketDate | Date | - | No | Yes | Written NULL / may be NULL |
| JobCount | Number | - | No | Yes | - |
| CampaignCount | Number | - | No | Yes | - |
| CampaignPageCount | Number | - | No | Yes | - |
| Sends | Decimal | 18,0 | No | Yes | - |
| Delivered | Decimal | 18,0 | No | Yes | - |
| Bounces | Decimal | 18,0 | No | Yes | - |
| UniqueOpens | Decimal | 18,0 | No | Yes | - |
| UniqueClicks | Decimal | 18,0 | No | Yes | - |
| Unsubscribes | Decimal | 18,0 | No | Yes | - |
| Complaints | Decimal | 18,0 | No | Yes | - |

PeriodKey is Text(36) here and Text(32) in the other supplied period-based DEs. The current keys fit both; this existing difference is preserved.

### RPT_UI_AcquisitionPeriod

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| RunID | Text | 36 | Yes | No | - |
| PeriodKey | Text | 32 | Yes | No | - |
| ScopeKey | Text | 100 | Yes | No | - |
| RowKey | Text | 120 | Yes | No | - |
| RowType | Text | 10 | No | No | - |
| SourceSystem | Text | 50 | No | Yes | Written NULL / may be NULL |
| SourceCode | Text | 50 | No | Yes | Written NULL / may be NULL |
| SubscriberCount | Decimal | 18,0 | No | Yes | - |
| PageNumber | Number | - | No | No | - |
| RowNumber | Number | - | No | No | - |
| SourceCount | Number | - | No | No | - |

### RPT_UI_AudiencePeriod

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| RunID | Text | 36 | Yes | No | - |
| PeriodKey | Text | 32 | Yes | No | - |
| ScopeKey | Text | 100 | Yes | No | - |
| RowKey | Text | 40 | Yes | No | - |
| RowType | Text | 10 | No | No | - |
| MarketCode | Text | 10 | No | Yes | Written NULL / may be NULL |
| MembershipTierCode | Text | 20 | No | Yes | Written NULL / may be NULL |
| SnapshotDate | Date | - | No | Yes | Written NULL / may be NULL |
| OpeningSnapshotDate | Date | - | No | Yes | Written NULL / may be NULL |
| StoredCount | Decimal | 18,0 | No | Yes | - |
| MemberCount | Decimal | 18,0 | No | Yes | - |
| NonMemberCount | Decimal | 18,0 | No | Yes | - |
| MarketableCount | Decimal | 18,0 | No | Yes | - |
| OpeningStoredCount | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| OpeningMemberCount | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| OpeningNonMemberCount | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |

### RPT_UI_Campaign

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| RunID | Text | 36 | Yes | No | - |
| PeriodKey | Text | 32 | Yes | No | - |
| ScopeKey | Text | 100 | Yes | No | - |
| JobID | Number | - | Yes | No | - |
| PageNumber | Number | - | No | No | - |
| RowNumber | Number | - | No | No | - |
| EmailName | Text | 200 | No | No | - |
| SendDate | Date | - | No | No | - |
| MarketCode | Text | 10 | No | No | - |
| AudienceType | Text | 12 | No | No | - |
| SendStage | Text | 10 | No | No | - |
| Sends | Decimal | 18,0 | No | Yes | - |
| Delivered | Decimal | 18,0 | No | Yes | - |
| Bounces | Decimal | 18,0 | No | Yes | - |
| UniqueOpens | Decimal | 18,0 | No | Yes | - |
| UniqueClicks | Decimal | 18,0 | No | Yes | - |
| Unsubscribes | Decimal | 18,0 | No | Yes | - |
| Complaints | Decimal | 18,0 | No | Yes | - |

### RPT_UI_JobStage

| Field | Type | Length / precision | Primary key | Nullable (screenshot) | NULL behaviour in this release |
|---|---|---|---|---|---|
| JobID | Number | - | Yes | No | - |
| EmailName | Text | 200 | No | No | - |
| SendDate | Date | - | No | Yes | Written NULL / may be NULL |
| MarketCode | Text | 10 | No | No | - |
| AudienceType | Text | 12 | No | No | - |
| SendKind | Text | 12 | No | No | - |
| SendStage | Text | 10 | No | No | - |
| JourneyID | Text | 50 | No | Yes | Written NULL / may be NULL |
| ActivityID | Text | 50 | No | Yes | Written NULL / may be NULL |
| HasSummary | Boolean | - | No | No | - |
| LastRecalculated | Date | - | No | Yes | Written NULL / may be NULL |
| Sends | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| Delivered | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| Bounces | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| UniqueOpens | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| UniqueClicks | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| Unsubscribes | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |
| Complaints | Decimal | 18,0 | No | Yes | Written NULL / may be NULL |

A missing job summary leaves LastRecalculated and all summary metric columns NULL. JourneyID is always NULL in the supplied staging query. ActivityID holds TriggererSendDefinitionObjectID, as in the supplied query.

## Daily Dashboard Refresh

Use 14 sequential steps, one activity in each step, in the order below. Keep activities writing to the same DE in separate steps. The existing schedule repeats daily with the London time-zone setting; confirm its actual time in Automation Studio rather than recreating it from the copied schedule display.

SQL activities are under `Query/Jarrang/Reporting/Dashboard`; scripts are under `Scripts/Jarrang/Reporting/Dashboard`. External keys below are the supplied activity identifiers. The new 065 activity uses the recommended external key 065-build-email-insights. The cleanup activity needs its own key if not already installed.

| Step | Activity | Type | Target | Data action |
|---|---|---|---|---|
| 010 | `010-begin-reporting-run` | Script | RPT_UI_Run | **Insert / update** |
| 020 | `020-register-reporting-periods` | Script | RPT_UI_Period | **Insert** |
| 030 | `030-stage-hertz-email-jobs` | SQL Query | RPT_UI_JobStage | **Overwrite** |
| 040 | `040-build-bau-email-totals` | SQL Query | RPT_UI_EmailPeriod | **Append** |
| 050 | `050-build-bau-email-trend` | SQL Query | RPT_UI_EmailPeriod | **Append** |
| 060 | `060-build-campaign-pages` | SQL Query | RPT_UI_Campaign | **Append** |
| 065 | `065-build-email-insights` | SQL Query | RPT_UI_EmailInsight | **Append** |
| 070 | `070-build-audience-totals` | SQL Query | RPT_UI_AudiencePeriod | **Append** |
| 080 | `080-build-audience-breakdowns` | SQL Query | RPT_UI_AudiencePeriod | **Append** |
| 090 | `090-build-audience-trend` | SQL Query | RPT_UI_AudiencePeriod | **Append** |
| 100 | `100-build-acquisition-totals` | SQL Query | RPT_UI_AcquisitionPeriod | **Append** |
| 110 | `110-build-acquisition-sources` | SQL Query | RPT_UI_AcquisitionPeriod | **Append** |
| 120 | `120-publish-reporting-run` | Script | RPT_UI_Run | **Update** |
| 130 | `130-cleanup-reporting-runs` | Script | Seven run-based UI DEs | **Update / delete** |

The pasted properties for 110 did not show a selected Data Action. Its SQL header says Append and it must coexist with totals created by 100; confirm **Append** in Automation Studio. Do not set 110 to Overwrite.

Start a complete refresh from 010. A new RunID isolates appended output from the previous successful report. Re-running an Append activity for the same BUILDING run can create duplicate output or a key violation. If restarting an interrupted build, use the complete workflow so 010 supersedes it and creates a fresh RunID. Prevent overlapping automation executions: 010 treats existing BUILDING runs as interrupted and closes them.

### Reporting dates

020 reads the latest STORED SnapshotDate, reduces it to midnight and uses it as the exclusive end of the email/acquisition period. DataThrough is the previous day. MONTH, QUARTER and YTD are chosen from DataThrough, not the automation execution date. For example, a 7 October 2026 snapshot produces DataThrough 6 October, keys `M202610`, `Q2026Q4`, `Y2026`, and an exclusive cutoff of 7 October. At a month/year boundary, the periods still reflect the day before the cutoff.

The audience closing snapshot is the cutoff snapshot itself. This is why audience counts can use the snapshot dated one day after email/acquisition DataThrough. Prior-year comparisons are disabled; ComparisonReady is false and prior/opening fields remain NULL.

CoverageStatus is assigned COMPLETE by the existing registration script. It is not an independent reconciliation of event coverage or every market's source freshness. Keep the foundation refreshes current and verify source coverage separately.

### Publication checks

120 retains the original core checks: exactly one BUILDING run, definition ui_v2, at least one period row, at least one staged BAU job with a summary among the first 50 BAU JobIDs, and at least one row in the email, audience and acquisition outputs. It additionally validates prepared insights for all three email periods and all configured scopes. The checks cover expected scope/row counts, contiguous ranks, duplicate jobs, stage-row identities and agreement with the original stage totals. Failed insight validation marks the run FAILED and leaves the previous READY run available. Only a passing run becomes READY and receives CompletedAt.

Insight validation uses three period-level totals reads and three period-level insight reads after one email-period metadata read. With the current market list, these have limits 118 and 820 respectively, including one extra row to detect overflow. This work happens in the automation. The checks do not independently reconcile source coverage, campaign/source pagination or every market's source data. The original 50-job sample limitation remains.

## Cleanup and retained history

### Current cleanup investigation

On 7 October, the supplied run history contained 11 controls: the oldest run, `de98be50-80e9-4a09-9f46-f7ffb2d0cfa0`, was PURGING and the other ten were READY. The newest three READY runs were dated 4, 5 and 6 October. Read-only diagnostics returned 1,386 EmailPeriod rows, 10,382 Campaign rows, 1,836 AudiencePeriod rows, 480 AcquisitionPeriod rows and nine Period rows for that oldest run. These are counts observed during investigation, not current live values.

Running 130 alone through the automation exposed a generic SSJS runtime error. Added logging subsequently recorded `DeleteData from RPT_UI_EmailPeriod / Y2026 | Unexpected DeleteData result: 0`. That exception was raised by the script's own return-value check; the deletion call did not throw the logged exception. A fresh independent read is required to establish which rows remain. A timeout is not established by this message.

The original script assumed that multiple DeleteData field/value pairs restricted a delete using AND. The SSJS reference allows multiple pairs but does not explicitly define their combination; the corresponding AMPscript reference illustrates alternative matches. The prior assurance of strict RunID-plus-PeriodKey restriction was too strong. The replacement removes that ambiguity by making every DeleteData call filter only the unique RunID.

A subsequent independent Query Studio check found no EmailPeriod rows for the oldest PURGING run. The three protected runs still had rows in all three periods: 4 October run had MONTH 396, QUARTER 198 and YTD 1,089; 5 October had MONTH 495, QUARTER 198 and YTD 1,089; 6 October had MONTH 594, QUARTER 198 and YTD 1,089. Those counts are consistent with the earlier 99-scope email configuration, before adding CZ/SK. This confirms email rows remain for each protected period; it does not independently reconcile metric values or the other DEs. The zero-return error did not imply that all old-run email rows remained. The reason for that zero return remains unconfirmed.

Replace the complete 130 activity with the packaged source. Both purgeData and removeRun have changed. Each payload DE is deleted once per run, followed by a lookup verifying that no rows for that run remain. A zero return is accepted only when that verification finds no rows. Run-control deletion is preceded by a separate lookup checking RunID, DashboardKey and expected status. The logger labels each deletion and verification, catches payload-cleanup exceptions and attempts to write details into ErrorSummary on that exact PURGING run, then rethrows. Existing FAILED-run error messages are not overwritten.

The independent protected-run email check above is complete. Following replacement of the complete 130 script with the packaged version and a cleanup-only execution, Rob reported eight RPT_UI_Run records. The reduction from 11 to eight is consistent with three obsolete runs completing cleanup under the configured cap. No further code change was made after that reported result. The underlying cause of the earlier zero return remains unconfirmed.

Two further cleanup-only executions are expected to reduce eight controls to five and then three, provided no new reporting runs are created between them and each execution completes successfully. Alternatively, the final daily cleanup step can clear the backlog gradually; each full successful refresh adds a new run before cleanup, so its net change differs from a cleanup-only execution. Keep 130 as the final step after publication. If a future activity fails, inspect ErrorSummary. Hard termination, errors outside purgeData or failure of the logging update may still leave no new ErrorSummary.

### Deletion scope and retention

130 can modify only:

- RPT_UI_EmailPeriod
- RPT_UI_Campaign
- RPT_UI_AudiencePeriod
- RPT_UI_AcquisitionPeriod
- RPT_UI_Period
- RPT_UI_Run

Every deletion filters exactly one specific RunID. RunID is the confirmed primary key of RPT_UI_Run and is generated using GUID by 010. Before control-record deletion, a separate lookup checks RunID, DashboardKey and expected status. No command deletes a DE object or clears an entire DE. The script does not touch customer audiences, subscribers, RPT_UI_JobStage or the foundation sources.

| Rule | Behaviour |
|---|---|
| Successful runs | Protect latest three READY runs ordered by CompletedAt DESC, RunID DESC; also protect the latest-started run |
| Failed run data | Retain until at least seven DateDiff days after CompletedAt |
| Failed run record | Retain until at least 30 DateDiff days after CompletedAt; preserve ErrorSummary and dates |
| Work per refresh | At most three processed obsolete runs; marking a failed run FAILED_CLEAN counts towards that limit |
| Active build | Any BUILDING run stops cleanup before deletion |
| Latest build failed/incomplete | Latest-started run must be READY, otherwise cleanup stops before deletion |
| Interrupted obsolete READY deletion | Mark PURGING first, retain control record until payload deletion succeeds, and resume next time |
| Failed data removed but log retained | Mark FAILED_CLEAN to avoid repeating the same data cleanup |
| Lookup limit | Stop before deletion if 2,000 control records are returned |

Age is calculated with AMPscript DateDiff in days using the stored completion date and SFMC Now; no browser/UK date parsing is used for this cleanup. The seven/30-day boundaries follow that function's day calculation.

Payload deletions are grouped by run, with one DeleteData call per DE. The script verifies that no rows for that run remain before proceeding to the next DE. The period DE is cleaned last, and the control record is removed after all five payload checks succeed. A whole-run deletion can be large: the three-run cap is not a row-count or execution-time guarantee. If a deletion times out, the PURGING control remains for retry and further batching design may be needed.

The dashboard reads only the latest READY run. Removing older generated report copies does not remove a currently displayed campaign from that protected run. A February campaign can still appear in the latest YTD results. Source history is retained. Obsolete versions of prepared reports are removed, including old period copies that the current UI no longer exposes; this cleanup is not an archive of every previous reporting period.

With 11 READY records, one standalone cleanup execution leaves eight, a second leaves five and a third leaves three. A full automation first creates a twelfth run, then the first cleanup leaves nine. Counts differ when failed-run records are retained or an activity stops. The current run count of 11 was reported before the pending refresh.

## Metrics and display behaviour

- BAU totals, trends and campaign pages use jobs with HasSummary = 1 and at least one positive Sends or Delivered count.
- CampaignCount is a count of jobs/sends, not a deduplicated campaign concept.
- Open rate: UniqueOpens / Delivered. Click-through rate: UniqueClicks / Delivered. Click-to-open rate: UniqueClicks / UniqueOpens.
- Bounce rate uses Sends. Unsubscribe and complaint rates use Delivered. Zero denominators display N/A.
- Unique opens/clicks are unique per send, not unique people across multiple campaigns. Opens can include privacy-related activity; delivery does not establish inbox placement.
- Stored and marketable counts come from RPT_Snap_Audience; these queries do not redefine or validate foundation counting rules. Marketable means the existing consent/publication eligibility, before upcoming-reservation suppression.
- Acquisition is gross new stored records, not new opt-ins or net database growth.
- With no matching audience/acquisition source rows, the existing totals queries can emit zero. A zero alone is not proof of complete source coverage.
- The current UI offers MONTH, QUARTER and YTD for the latest prepared periods. It does not offer arbitrary historical month selection.

## Changes included on 7 October 2026 (historical baseline)

| Location | Change |
|---|---|
| All four CloudPages: CONFIG.markets | Added CZ and SK |
| All four CloudPages: MARKETS display labels | Added Czechia and Slovakia |
| All four CloudPages: shared audience reader | Market row budget follows config.markets.length - 1 |
| 030 | Recognises _EUCZ_ and _EUSK_ |
| 040, 050, 060, 070, 090, 100 | Added CZ/SK to market scope lists |
| 080 | Added CZ/SK to both market lists |
| 110 | No market-code change; scopes already derive from source |
| 010, 020, 120 | No functional change |
| 130 | New coordinated cleanup script |
| DE fields | No changes required for CZ/SK or the cleanup statuses |

## Verification

Package checks cover JavaScript syntax, the four page configurations, CZ/SK list replacements, DE field coverage, source-file links, the ZIP structure and activity-code consistency with this reference. Cleanup behaviour was checked with simulated native platform functions, including retained runs, failed-run ages, build guards, interruption recovery and unrelated DE records. These checks do not substitute for a live SFMC run.

Run the complete automation after saving the activities and publishing the updated pages. Confirm all 14 steps complete, the new run is READY, and CZ/SK can be selected on all four pages. Review zero results against the foundation data before treating them as genuine empty markets.

For the current configuration, a new run should have nine RPT_UI_Period rows. TOTAL row counts should be 351 in RPT_UI_EmailPeriod (3 periods x 13 market filters x 3 audiences x 3 stages), 585 in RPT_UI_AudiencePeriod (3 periods x 13 market filters x 15 audience/tier combinations), and 117 in RPT_UI_AcquisitionPeriod (3 periods x 13 market filters x 3 audiences). These are expected generated totals, not proof of source coverage. Campaign and trend/source row counts vary.

Diagnostic queries for Query Studio:

```sql
SELECT RunID, Status, StartedAt, CompletedAt, DefinitionVersion, ErrorSummary
FROM RPT_UI_Run
WHERE DashboardKey = 'HERTZ_EMEA'
```

```sql
SELECT p.RunID, p.Area, p.PeriodType, p.PeriodKey, p.DataThrough,
       p.ClosingSnapshotDate, p.CoverageStatus
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
WHERE r.RunID = 'REPLACE_WITH_NEW_RUN_ID'
```

```sql
SELECT JobID, EmailName, MarketCode, SendDate, Sends
FROM RPT_UI_JobStage
WHERE MarketCode IN ('CZ', 'SK')
   OR EmailName LIKE '%EUCZ%'
   OR EmailName LIKE '%EUSK%'
```

```sql
SELECT ScopeKey, Sends, Delivered, CampaignCount
FROM RPT_UI_EmailPeriod
WHERE RunID = 'REPLACE_WITH_NEW_RUN_ID'
  AND RowKey = 'TOTAL'
  AND (ScopeKey LIKE 'M=CZ|%' OR ScopeKey LIKE 'M=SK|%')
```

After cleanup, verify the protected RunIDs still have their prepared rows. A backlog can require several executions. If cleanup fails after publication, the newly published READY run remains available and the obsolete PURGING run can resume later.

## Full activity code

Copy SQL into SQL Query activities and use the stated target/action. Copy each complete `<script runat="server">` block into its Script activity. The same code is also supplied as individual files in `automation/`.

### 010-begin-reporting-run

Closes up to 50 superseded BUILDING runs as FAILED and creates a new GUID RunID with status BUILDING.

- Target: `RPT_UI_Run`
- Data action: **Insert / update**
- External key: `eb5c5f3f-b2b6-444b-9087-4c223bf43422`
- Source: [automation/010-begin-reporting-run.ssjs.html](automation/010-begin-reporting-run.ssjs.html)

```html
<script runat="server">
var CONFIG = {
    DASHBOARD_KEY: 'HERTZ_EMEA',
    DEFINITION_VERSION: 'ui_v2',
    RUN_DE: 'RPT_UI_Run'
};
function stop(message) { throw new Error(message); }
var now = Platform.Function.Now();
var existing = Platform.Function.LookupOrderedRows(
    CONFIG.RUN_DE, 50, 'StartedAt DESC',
    ['DashboardKey', 'Status'], [CONFIG.DASHBOARD_KEY, 'BUILDING']
) || [];
for (var i = 0; i < existing.length; i++) {
    var updated = Platform.Function.UpdateData(
        CONFIG.RUN_DE,
        ['RunID', 'DashboardKey', 'Status'],
        [existing[i].RunID, CONFIG.DASHBOARD_KEY, 'BUILDING'],
        ['Status', 'CompletedAt', 'ErrorSummary'],
        ['FAILED', now, 'Superseded by a new reporting run after an interrupted build.']
    );
    if (Number(updated) !== 1) {
        stop('Could not close an existing BUILDING reporting run.');
    }
}
var runID = Platform.Function.GUID();
var inserted = Platform.Function.InsertData(
    CONFIG.RUN_DE,
    ['RunID', 'DashboardKey', 'Status', 'StartedAt', 'DefinitionVersion'],
    [runID, CONFIG.DASHBOARD_KEY, 'BUILDING', now, CONFIG.DEFINITION_VERSION]
);
if (Number(inserted) !== 1) { stop('Could not create the new reporting run.'); }
</script>
```

### 020-register-reporting-periods

Creates nine period rows from the latest STORED audience snapshot: MONTH, QUARTER and YTD for each area.

- Target: `RPT_UI_Period`
- Data action: **Insert**
- External key: `aea28a66-5a77-4f88-b1b0-bd4637ba807b`
- Source: [automation/020-register-reporting-periods.ssjs.html](automation/020-register-reporting-periods.ssjs.html)

```html
<script runat="server">
/*
Creates MONTH, QUARTER and YTD rows for EMAIL_BAU, AUDIENCE and ACQUISITION.
The cutoff is the latest STORED audience SnapshotDate.
Prior-year comparison rows are not created in this release.
*/
var CONFIG = {
    DASHBOARD_KEY: 'HERTZ_EMEA',
    DEFINITION_VERSION: 'ui_v2',
    RUN_DE: 'RPT_UI_Run',
    PERIOD_DE: 'RPT_UI_Period',
    AUDIENCE_SOURCE_DE: 'RPT_Snap_Audience'
};
function stop(message) { throw new Error(message); }
function orderedRows(name, count, orderBy, columns, values) {
    return Platform.Function.LookupOrderedRows(name, count, orderBy, columns, values) || [];
}
function pad2(value) { return value < 10 ? '0' + value : String(value); }
function cloneDate(value) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}
function addDays(value, days) {
    var result = cloneDate(value);
    result.setDate(result.getDate() + days);
    return result;
}
function sqlDate(value) {
    return value.getFullYear() + '-' + pad2(value.getMonth() + 1) + '-' + pad2(value.getDate()) + ' 00:00:00';
}
function monthKey(value) { return 'M' + value.getFullYear() + pad2(value.getMonth() + 1); }
function quarterKey(value) {
    return 'Q' + value.getFullYear() + 'Q' + (Math.floor(value.getMonth() / 3) + 1);
}
function yearKey(value) { return 'Y' + value.getFullYear(); }
function insertPeriod(runID, area, periodKey, periodType, periodStart, periodEndExclusive, dataThrough, closingSnapshotDate) {
    var inserted = Platform.Function.InsertData(
        CONFIG.PERIOD_DE,
        [
            'RunID', 'Area', 'PeriodKey', 'PeriodType', 'PeriodStart',
            'PeriodEndExclusive', 'PriorPeriodKey', 'PriorStart', 'PriorEndExclusive',
            'DataThrough', 'CoverageStatus', 'ComparisonReady', 'OpeningSnapshotDate',
            'ClosingSnapshotDate', 'DefinitionVersion', 'ReasonCode'
        ],
        [
            runID, area, periodKey, periodType, sqlDate(periodStart),
            sqlDate(periodEndExclusive), null, null, null,
            sqlDate(dataThrough), 'COMPLETE', 0, null,
            closingSnapshotDate ? sqlDate(closingSnapshotDate) : null,
            CONFIG.DEFINITION_VERSION, 'DAILY_BUILD'
        ]
    );
    if (Number(inserted) !== 1) { stop('Could not register ' + area + ' / ' + periodKey + '.'); }
}
var runs = orderedRows(
    CONFIG.RUN_DE, 2, 'StartedAt DESC',
    ['DashboardKey', 'Status'], [CONFIG.DASHBOARD_KEY, 'BUILDING']
);
if (runs.length !== 1) { stop('Expected exactly one BUILDING reporting run.'); }
var run = runs[0];
if (String(run.DefinitionVersion) !== CONFIG.DEFINITION_VERSION) {
    stop('Reporting definition version mismatch.');
}
var existingPeriods = orderedRows(CONFIG.PERIOD_DE, 1, 'PeriodKey ASC', ['RunID'], [run.RunID]);
if (existingPeriods.length > 0) { stop('Reporting periods already exist for this RunID.'); }
var latestSnapshots = orderedRows(
    CONFIG.AUDIENCE_SOURCE_DE, 1, 'SnapshotDate DESC',
    ['PopulationType'], ['STORED']
);
if (latestSnapshots.length !== 1 || !latestSnapshots[0].SnapshotDate) {
    stop('No STORED audience snapshot is available to set the reporting cutoff.');
}
var cutoff = cloneDate(new Date(String(latestSnapshots[0].SnapshotDate)));
if (isNaN(cutoff.getTime())) { stop('Could not parse the latest audience SnapshotDate.'); }
var dataThrough = addDays(cutoff, -1);
var monthStart = new Date(dataThrough.getFullYear(), dataThrough.getMonth(), 1);
var quarterStart = new Date(dataThrough.getFullYear(), Math.floor(dataThrough.getMonth() / 3) * 3, 1);
var yearStart = new Date(dataThrough.getFullYear(), 0, 1);
var periods = [
    { key: monthKey(dataThrough), type: 'MONTH', start: monthStart },
    { key: quarterKey(dataThrough), type: 'QUARTER', start: quarterStart },
    { key: yearKey(dataThrough), type: 'YTD', start: yearStart }
];
var areas = ['EMAIL_BAU', 'AUDIENCE', 'ACQUISITION'];
for (var i = 0; i < areas.length; i++) {
    for (var j = 0; j < periods.length; j++) {
        insertPeriod(
            run.RunID, areas[i], periods[j].key, periods[j].type,
            periods[j].start, cutoff, dataThrough,
            areas[i] === 'AUDIENCE' ? cutoff : null
        );
    }
}
</script>
```

### 030-stage-hertz-email-jobs

Classifies jobs once and attaches prepared job metrics. Journey Activity names take precedence over Content Builder email names.

- Target: `RPT_UI_JobStage`
- Data action: **Overwrite**
- External key: `E2CA59EB-9EF5-42A5-9213-405F304D9754`
- Source: [automation/030-stage-hertz-email-jobs.sql](automation/030-stage-hertz-email-jobs.sql)

```sql
/*
HERTZ | Reporting | 030-stage-hertz-email-jobs
Target: RPT_UI_JobStage
Action: Overwrite
*/
SELECT
    x.JobID,
    x.ReportingName AS EmailName,
    x.SendDate,
    CASE
        WHEN CHARINDEX('_EUGB_', UPPER(x.ReportingName)) > 0
          OR CHARINDEX('_EUUK_', UPPER(x.ReportingName)) > 0 THEN 'GB'
        WHEN CHARINDEX('_EUFR_', UPPER(x.ReportingName)) > 0 THEN 'FR'
        WHEN CHARINDEX('_EUDE_', UPPER(x.ReportingName)) > 0 THEN 'DE'
        WHEN CHARINDEX('_EUIT_', UPPER(x.ReportingName)) > 0 THEN 'IT'
        WHEN CHARINDEX('_EUES_', UPPER(x.ReportingName)) > 0 THEN 'ES'
        WHEN CHARINDEX('_EUNL_', UPPER(x.ReportingName)) > 0 THEN 'NL'
        WHEN CHARINDEX('_EUBE_', UPPER(x.ReportingName)) > 0 THEN 'BE'
        WHEN CHARINDEX('_EULU_', UPPER(x.ReportingName)) > 0 THEN 'LU'
        WHEN CHARINDEX('_EUNO_', UPPER(x.ReportingName)) > 0 THEN 'NO'
        WHEN CHARINDEX('_EUSE_', UPPER(x.ReportingName)) > 0
          OR CHARINDEX('_EUSV_', UPPER(x.ReportingName)) > 0 THEN 'SE'
        WHEN CHARINDEX('_EUCZ_', UPPER(x.ReportingName)) > 0 THEN 'CZ'
        WHEN CHARINDEX('_EUSK_', UPPER(x.ReportingName)) > 0 THEN 'SK'
        ELSE 'UNKNOWN'
    END AS MarketCode,
    CASE
        WHEN CHARINDEX('_GPR_', UPPER(x.ReportingName)) > 0 THEN 'MEMBER'
        WHEN CHARINDEX('_NON_', UPPER(x.ReportingName)) > 0 THEN 'NON_MEMBER'
        ELSE 'UNKNOWN'
    END AS AudienceType,
    CASE
        WHEN (CHARINDEX('_PNT_', UPPER(x.ReportingName)) > 0
           OR CHARINDEX('_RM_', UPPER(x.ReportingName)) > 0)
         AND CHARINDEX('TRANSACTIONAL', UPPER(COALESCE(x.SendClassification, ''))) = 0
         AND CHARINDEX('_EMAIL_TXN_', UPPER(x.ReportingName)) = 0
        THEN 'BAU'
        ELSE 'UNKNOWN'
    END AS SendKind,
    CASE
        WHEN CHARINDEX('_PNT_', UPPER(x.ReportingName)) > 0 THEN 'PNT'
        WHEN CHARINDEX('_RM_', UPPER(x.ReportingName)) > 0 THEN 'RM'
        ELSE 'UNKNOWN'
    END AS SendStage,
    CAST(NULL AS VARCHAR(50)) AS JourneyID,
    CAST(x.TriggererSendDefinitionObjectID AS VARCHAR(50)) AS ActivityID,
    CASE WHEN s.JobID IS NULL THEN 0 ELSE 1 END AS HasSummary,
    s.LastRecalculated,
    CAST(s.Sends AS DECIMAL(18,0)) AS Sends,
    CAST(s.Delivered AS DECIMAL(18,0)) AS Delivered,
    CAST(s.Bounces AS DECIMAL(18,0)) AS Bounces,
    CAST(s.UniqueOpens AS DECIMAL(18,0)) AS UniqueOpens,
    CAST(s.UniqueClicks AS DECIMAL(18,0)) AS UniqueClicks,
    CAST(s.Unsubscribes AS DECIMAL(18,0)) AS Unsubscribes,
    CAST(s.Complaints AS DECIMAL(18,0)) AS Complaints
FROM (
    SELECT
        j.JobID,
        COALESCE(NULLIF(ja.ActivityName, ''), j.EmailName) AS ReportingName,
        COALESCE(j.PickupTime, j.DeliveredTime) AS SendDate,
        j.SendClassification,
        j.TriggererSendDefinitionObjectID
    FROM RPT_Dim_Job j
    LEFT JOIN (
        SELECT JourneyActivityObjectID, MAX(ActivityName) AS ActivityName
        FROM _JourneyActivity
        GROUP BY JourneyActivityObjectID
    ) ja
        ON j.TriggererSendDefinitionObjectID = ja.JourneyActivityObjectID
    WHERE j.EmailName IS NOT NULL
      AND CHARINDEX('_H_EU', UPPER(j.EmailName)) > 0
) x
LEFT JOIN RPT_Agg_JobSummary s ON s.JobID = x.JobID
```

### 040-build-bau-email-totals

Creates TOTAL rows for every period, market, audience and send-stage scope. Empty scopes receive zero totals.

- Target: `RPT_UI_EmailPeriod`
- Data action: **Append**
- External key: `41C04E59-E01D-477F-A788-A63700210CE6`
- Source: [automation/040-build-bau-email-totals.sql](automation/040-build-bau-email-totals.sql)

```sql
/*
HERTZ | Reporting | 040-build-bau-email-totals
Target: RPT_UI_EmailPeriod
Action: Append
*/
SELECT
    p.RunID,
    p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
    'TOTAL' AS RowKey,
    'TOTAL' AS RowType,
    CAST(NULL AS DATETIME) AS BucketDate,
    COUNT(j.JobID) AS JobCount,
    COUNT(j.JobID) AS CampaignCount,
    CAST(CEILING(COUNT(j.JobID) / 25.0) AS INT) AS CampaignPageCount,
    CAST(COALESCE(SUM(j.Sends), 0) AS DECIMAL(18,0)) AS Sends,
    CAST(COALESCE(SUM(j.Delivered), 0) AS DECIMAL(18,0)) AS Delivered,
    CAST(COALESCE(SUM(j.Bounces), 0) AS DECIMAL(18,0)) AS Bounces,
    CAST(COALESCE(SUM(j.UniqueOpens), 0) AS DECIMAL(18,0)) AS UniqueOpens,
    CAST(COALESCE(SUM(j.UniqueClicks), 0) AS DECIMAL(18,0)) AS UniqueClicks,
    CAST(COALESCE(SUM(j.Unsubscribes), 0) AS DECIMAL(18,0)) AS Unsubscribes,
    CAST(COALESCE(SUM(j.Complaints), 0) AS DECIMAL(18,0)) AS Complaints
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS StageFilter
    UNION ALL SELECT 'PNT'
    UNION ALL SELECT 'RM'
) s
LEFT JOIN RPT_UI_JobStage j
    ON j.SendKind = 'BAU'
   AND j.HasSummary = 1
   AND (COALESCE(j.Sends, 0) > 0 OR COALESCE(j.Delivered, 0) > 0)
   AND j.SendDate >= p.PeriodStart
   AND j.SendDate < p.PeriodEndExclusive
   AND (m.MarketFilter = 'ALL' OR j.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR j.AudienceType = a.AudienceFilter)
   AND (s.StageFilter = 'ALL' OR j.SendStage = s.StageFilter)
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'EMAIL_BAU'
  AND p.ReasonCode = 'DAILY_BUILD'
GROUP BY p.RunID, p.PeriodKey, m.MarketFilter, a.AudienceFilter, s.StageFilter
```

### 050-build-bau-email-trend

Creates daily email buckets for MONTH and monthly buckets for QUARTER/YTD, including zero buckets.

- Target: `RPT_UI_EmailPeriod`
- Data action: **Append**
- External key: `F986C220-4102-4A47-9E93-606B6EEE98AF`
- Source: [automation/050-build-bau-email-trend.sql](automation/050-build-bau-email-trend.sql)

```sql
/*
HERTZ | Reporting | 050-build-bau-email-trend
Target: RPT_UI_EmailPeriod
Action: Append
*/
SELECT
    b.RunID,
    b.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
    CASE WHEN b.RowType = 'DAY' THEN
        'D:' + CAST(YEAR(b.BucketDate) AS VARCHAR(4))
        + RIGHT('0' + CAST(MONTH(b.BucketDate) AS VARCHAR(2)), 2)
        + RIGHT('0' + CAST(DAY(b.BucketDate) AS VARCHAR(2)), 2)
    ELSE
        'M:' + CAST(YEAR(b.BucketDate) AS VARCHAR(4))
        + RIGHT('0' + CAST(MONTH(b.BucketDate) AS VARCHAR(2)), 2)
    END AS RowKey,
    b.RowType,
    b.BucketDate,
    COUNT(j.JobID) AS JobCount,
    COUNT(j.JobID) AS CampaignCount,
    CAST(CEILING(COUNT(j.JobID) / 25.0) AS INT) AS CampaignPageCount,
    CAST(COALESCE(SUM(j.Sends), 0) AS DECIMAL(18,0)) AS Sends,
    CAST(COALESCE(SUM(j.Delivered), 0) AS DECIMAL(18,0)) AS Delivered,
    CAST(COALESCE(SUM(j.Bounces), 0) AS DECIMAL(18,0)) AS Bounces,
    CAST(COALESCE(SUM(j.UniqueOpens), 0) AS DECIMAL(18,0)) AS UniqueOpens,
    CAST(COALESCE(SUM(j.UniqueClicks), 0) AS DECIMAL(18,0)) AS UniqueClicks,
    CAST(COALESCE(SUM(j.Unsubscribes), 0) AS DECIMAL(18,0)) AS Unsubscribes,
    CAST(COALESCE(SUM(j.Complaints), 0) AS DECIMAL(18,0)) AS Complaints
FROM (
    SELECT
        p.RunID, p.PeriodKey, p.PeriodType,
        CASE WHEN p.PeriodType = 'MONTH' THEN 'DAY' ELSE 'MONTH' END AS RowType,
        CASE WHEN p.PeriodType = 'MONTH' THEN DATEADD(DAY, n.n, p.PeriodStart)
             ELSE DATEADD(MONTH, n.n, p.PeriodStart) END AS BucketDate,
        CASE
            WHEN p.PeriodType = 'MONTH' THEN DATEADD(DAY, n.n + 1, p.PeriodStart)
            WHEN DATEADD(MONTH, n.n + 1, p.PeriodStart) > p.PeriodEndExclusive
                THEN p.PeriodEndExclusive
            ELSE DATEADD(MONTH, n.n + 1, p.PeriodStart)
        END AS BucketEnd
    FROM RPT_UI_Period p
    INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
    CROSS JOIN (
        SELECT 0 AS n
        UNION ALL SELECT 1
        UNION ALL SELECT 2
        UNION ALL SELECT 3
        UNION ALL SELECT 4
        UNION ALL SELECT 5
        UNION ALL SELECT 6
        UNION ALL SELECT 7
        UNION ALL SELECT 8
        UNION ALL SELECT 9
        UNION ALL SELECT 10
        UNION ALL SELECT 11
        UNION ALL SELECT 12
        UNION ALL SELECT 13
        UNION ALL SELECT 14
        UNION ALL SELECT 15
        UNION ALL SELECT 16
        UNION ALL SELECT 17
        UNION ALL SELECT 18
        UNION ALL SELECT 19
        UNION ALL SELECT 20
        UNION ALL SELECT 21
        UNION ALL SELECT 22
        UNION ALL SELECT 23
        UNION ALL SELECT 24
        UNION ALL SELECT 25
        UNION ALL SELECT 26
        UNION ALL SELECT 27
        UNION ALL SELECT 28
        UNION ALL SELECT 29
        UNION ALL SELECT 30
    ) n
    WHERE r.DashboardKey = 'HERTZ_EMEA'
      AND r.Status = 'BUILDING'
      AND p.Area = 'EMAIL_BAU'
      AND p.ReasonCode = 'DAILY_BUILD'
      AND (
          (p.PeriodType = 'MONTH' AND n.n < DATEDIFF(DAY, p.PeriodStart, p.PeriodEndExclusive))
          OR (
              p.PeriodType <> 'MONTH'
              AND n.n <= DATEDIFF(MONTH, p.PeriodStart, DATEADD(DAY, -1, p.PeriodEndExclusive))
          )
      )
) b
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS StageFilter
    UNION ALL SELECT 'PNT'
    UNION ALL SELECT 'RM'
) s
LEFT JOIN RPT_UI_JobStage j
    ON j.SendKind = 'BAU'
   AND j.HasSummary = 1
   AND (COALESCE(j.Sends, 0) > 0 OR COALESCE(j.Delivered, 0) > 0)
   AND j.SendDate >= b.BucketDate
   AND j.SendDate < b.BucketEnd
   AND (m.MarketFilter = 'ALL' OR j.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR j.AudienceType = a.AudienceFilter)
   AND (s.StageFilter = 'ALL' OR j.SendStage = s.StageFilter)
GROUP BY b.RunID, b.PeriodKey, b.RowType, b.BucketDate,
    m.MarketFilter, a.AudienceFilter, s.StageFilter
```

### 060-build-campaign-pages

Ranks eligible jobs by send date and JobID, newest first, with 25 rows per page in each scope.

- Target: `RPT_UI_Campaign`
- Data action: **Append**
- External key: `B55C056F-683D-486F-895A-9517BAE2D90A`
- Source: [automation/060-build-campaign-pages.sql](automation/060-build-campaign-pages.sql)

```sql
/*
HERTZ | Reporting | 060-build-campaign-pages
Target: RPT_UI_Campaign
Action: Append
*/
SELECT
    ranked.RunID, ranked.PeriodKey, ranked.ScopeKey, ranked.JobID,
    CAST(FLOOR((ranked.RowNumber - 1) / 25.0) + 1 AS INT) AS PageNumber,
    ranked.RowNumber,
    ranked.EmailName,
    ranked.SendDate,
    ranked.MarketCode,
    ranked.AudienceType,
    ranked.SendStage,
    ranked.Sends,
    ranked.Delivered,
    ranked.Bounces,
    ranked.UniqueOpens,
    ranked.UniqueClicks,
    ranked.Unsubscribes,
    ranked.Complaints
FROM (
    SELECT base.*,
        ROW_NUMBER() OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
            ORDER BY base.SendDate DESC, base.JobID DESC
        ) AS RowNumber
    FROM (
        SELECT
            p.RunID, p.PeriodKey,
            'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
            j.JobID, j.EmailName, j.SendDate, j.MarketCode, j.AudienceType, j.SendStage,
            j.Sends,
            j.Delivered,
            j.Bounces,
            j.UniqueOpens,
            j.UniqueClicks,
            j.Unsubscribes,
            j.Complaints
        FROM RPT_UI_Period p
        INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
        INNER JOIN RPT_UI_JobStage j
    ON j.SendKind = 'BAU'
   AND j.HasSummary = 1
   AND (COALESCE(j.Sends, 0) > 0 OR COALESCE(j.Delivered, 0) > 0)
   AND j.SendDate >= p.PeriodStart
   AND j.SendDate < p.PeriodEndExclusive
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS StageFilter
    UNION ALL SELECT 'PNT'
    UNION ALL SELECT 'RM'
) s
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'EMAIL_BAU'
  AND p.ReasonCode = 'DAILY_BUILD'
   AND (m.MarketFilter = 'ALL' OR j.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR j.AudienceType = a.AudienceFilter)
   AND (s.StageFilter = 'ALL' OR j.SendStage = s.StageFilter)
    ) base
) ranked
```

### 065-build-email-insights

- Target: `RPT_UI_EmailInsight`
- Data action: **Append**
- External key: `065-build-email-insights (recommended new key)`

Creates ranked sends and PNT/RM comparison totals from prepared UI data for every filter scope.

```sql
/*
HERTZ | Reporting | 065-build-email-insights
Target: RPT_UI_EmailInsight
Action: Append
Run in its own sequential step after 060, before 120.
Only prepared UI rows for the current BUILDING run are read.
*/
SELECT
    ranked.RunID,
    ranked.PeriodKey,
    ranked.ScopeKey,
    'TOP:' + CAST(ranked.InsightRank AS VARCHAR(10)) AS RowKey,
    'TOP_SEND' AS RowType,
    CAST(ranked.InsightRank AS INT) AS SortOrder,
    ranked.JobID,
    ranked.EmailName,
    ranked.SendDate,
    ranked.MarketCode,
    ranked.AudienceType,
    ranked.SendStage,
    ranked.Sends,
    ranked.Delivered,
    ranked.Bounces,
    ranked.UniqueOpens,
    ranked.UniqueClicks,
    ranked.Unsubscribes,
    ranked.Complaints
FROM (
    SELECT c.*,
        ROW_NUMBER() OVER (
            PARTITION BY c.RunID, c.PeriodKey, c.ScopeKey
            ORDER BY c.UniqueClicks DESC, c.Delivered DESC, c.JobID DESC
        ) AS InsightRank
    FROM RPT_UI_Campaign c
    INNER JOIN RPT_UI_Run r ON r.RunID = c.RunID
    WHERE r.DashboardKey = 'HERTZ_EMEA'
      AND r.Status = 'BUILDING'
      AND r.DefinitionVersion = 'ui_v2'
) ranked
WHERE ranked.InsightRank <= 5

UNION ALL

SELECT
    viewTotal.RunID,
    viewTotal.PeriodKey,
    viewTotal.ScopeKey,
    'STAGE:' + stages.SendStage AS RowKey,
    'STAGE' AS RowType,
    stages.SortOrder,
    CAST(NULL AS INT) AS JobID,
    CAST(NULL AS VARCHAR(200)) AS EmailName,
    CAST(NULL AS DATETIME) AS SendDate,
    CAST(NULL AS VARCHAR(10)) AS MarketCode,
    CAST(NULL AS VARCHAR(12)) AS AudienceType,
    stages.SendStage,
    stageTotal.Sends,
    stageTotal.Delivered,
    stageTotal.Bounces,
    stageTotal.UniqueOpens,
    stageTotal.UniqueClicks,
    stageTotal.Unsubscribes,
    stageTotal.Complaints
FROM RPT_UI_EmailPeriod viewTotal
INNER JOIN RPT_UI_Run r ON r.RunID = viewTotal.RunID
CROSS JOIN (
    SELECT 'PNT' AS SendStage, 6 AS SortOrder
    UNION ALL SELECT 'RM', 7
) stages
INNER JOIN RPT_UI_EmailPeriod stageTotal
    ON stageTotal.RunID = viewTotal.RunID
   AND stageTotal.PeriodKey = viewTotal.PeriodKey
   AND stageTotal.ScopeKey =
       LEFT(viewTotal.ScopeKey, CHARINDEX('|S=', viewTotal.ScopeKey) + 2)
       + stages.SendStage
   AND stageTotal.RowKey = 'TOTAL'
   AND stageTotal.RowType = 'TOTAL'
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND r.DefinitionVersion = 'ui_v2'
  AND viewTotal.RowKey = 'TOTAL'
  AND viewTotal.RowType = 'TOTAL'
```

### 070-build-audience-totals

Creates stored, member, non-member and marketable totals from the closing snapshot. Opening/growth fields remain NULL.

- Target: `RPT_UI_AudiencePeriod`
- Data action: **Append**
- External key: `6856C7C3-F7DB-4F74-804E-926C8405DF32`
- Source: [automation/070-build-audience-totals.sql](automation/070-build-audience-totals.sql)

```sql
/*
HERTZ | Reporting | 070-build-audience-totals
Target: RPT_UI_AudiencePeriod
Action: Append
*/
SELECT
    p.RunID, p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|T=' + t.TierFilter AS ScopeKey,
    'TOTAL' AS RowKey,
    'TOTAL' AS RowType,
    CASE WHEN m.MarketFilter = 'ALL' THEN NULL ELSE m.MarketFilter END AS MarketCode,
    CASE WHEN t.TierFilter = 'ALL' THEN NULL ELSE t.TierFilter END AS MembershipTierCode,
    p.ClosingSnapshotDate AS SnapshotDate,
    CAST(NULL AS DATETIME) AS OpeningSnapshotDate,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS StoredCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'NON_MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS NonMemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'MARKETABLE' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MarketableCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningStoredCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningMemberCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningNonMemberCount
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS TierFilter
    UNION ALL SELECT 'RG'
    UNION ALL SELECT 'PC'
    UNION ALL SELECT 'FG'
    UNION ALL SELECT 'PL'
    UNION ALL SELECT 'NM'
    UNION ALL SELECT 'UNKNOWN'
) t
LEFT JOIN RPT_Snap_Audience src
    ON src.SnapshotDate = p.ClosingSnapshotDate
   AND (m.MarketFilter = 'ALL' OR src.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR src.AudienceType = a.AudienceFilter)
   AND (t.TierFilter = 'ALL' OR (src.AudienceType = 'MEMBER' AND src.MembershipTierCode = t.TierFilter))
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'AUDIENCE'
  AND p.ReasonCode = 'DAILY_BUILD'
  AND (a.AudienceFilter <> 'NON_MEMBER' OR t.TierFilter = 'ALL')
GROUP BY p.RunID, p.PeriodKey, p.ClosingSnapshotDate,
    m.MarketFilter, a.AudienceFilter, t.TierFilter
```

### 080-build-audience-breakdowns

Creates 12 market rows beneath ALL-market scopes and six member-tier rows beneath ALL-tier scopes. Both market lists include CZ/SK.

- Target: `RPT_UI_AudiencePeriod`
- Data action: **Append**
- External key: `46186551-E522-4063-823E-8AFEB81DEA0C`
- Source: [automation/080-build-audience-breakdowns.sql](automation/080-build-audience-breakdowns.sql)

```sql
/*
HERTZ | Reporting | 080-build-audience-breakdowns
Target: RPT_UI_AudiencePeriod
Action: Append
*/
/* Market breakdowns under M=ALL scopes. */
SELECT
    p.RunID, p.PeriodKey,
    'M=ALL|A=' + a.AudienceFilter + '|T=' + t.TierFilter AS ScopeKey,
    'MARKET:' + mr.MarketCode AS RowKey,
    'MARKET' AS RowType,
    mr.MarketCode,
    CASE WHEN t.TierFilter = 'ALL' THEN NULL ELSE t.TierFilter END AS MembershipTierCode,
    p.ClosingSnapshotDate AS SnapshotDate,
    CAST(NULL AS DATETIME) AS OpeningSnapshotDate,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS StoredCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'NON_MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS NonMemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'MARKETABLE' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MarketableCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningStoredCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningMemberCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningNonMemberCount
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
CROSS JOIN (
    SELECT 'GB' AS MarketCode
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) mr
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS TierFilter
    UNION ALL SELECT 'RG'
    UNION ALL SELECT 'PC'
    UNION ALL SELECT 'FG'
    UNION ALL SELECT 'PL'
    UNION ALL SELECT 'NM'
    UNION ALL SELECT 'UNKNOWN'
) t
LEFT JOIN RPT_Snap_Audience src
    ON src.SnapshotDate = p.ClosingSnapshotDate
   AND src.MarketCode = mr.MarketCode
   AND (a.AudienceFilter = 'ALL' OR src.AudienceType = a.AudienceFilter)
   AND (t.TierFilter = 'ALL' OR (src.AudienceType = 'MEMBER' AND src.MembershipTierCode = t.TierFilter))
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'AUDIENCE'
  AND p.ReasonCode = 'DAILY_BUILD'
  AND (a.AudienceFilter <> 'NON_MEMBER' OR t.TierFilter = 'ALL')
GROUP BY p.RunID, p.PeriodKey, p.ClosingSnapshotDate,
    mr.MarketCode, a.AudienceFilter, t.TierFilter

UNION ALL

/* Membership-tier breakdowns under T=ALL scopes. */
SELECT
    p.RunID, p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|T=ALL' AS ScopeKey,
    'TIER:' + tr.TierCode AS RowKey,
    'TIER' AS RowType,
    CASE WHEN m.MarketFilter = 'ALL' THEN NULL ELSE m.MarketFilter END AS MarketCode,
    tr.TierCode AS MembershipTierCode,
    p.ClosingSnapshotDate AS SnapshotDate,
    CAST(NULL AS DATETIME) AS OpeningSnapshotDate,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS StoredCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MemberCount,
    CAST(0 AS DECIMAL(18,0)) AS NonMemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'MARKETABLE' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MarketableCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningStoredCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningMemberCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningNonMemberCount
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
) a
CROSS JOIN (
    SELECT 'RG' AS TierCode
    UNION ALL SELECT 'PC'
    UNION ALL SELECT 'FG'
    UNION ALL SELECT 'PL'
    UNION ALL SELECT 'NM'
    UNION ALL SELECT 'UNKNOWN'
) tr
LEFT JOIN RPT_Snap_Audience src
    ON src.SnapshotDate = p.ClosingSnapshotDate
   AND src.AudienceType = 'MEMBER'
   AND src.MembershipTierCode = tr.TierCode
   AND (m.MarketFilter = 'ALL' OR src.MarketCode = m.MarketFilter)
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'AUDIENCE'
  AND p.ReasonCode = 'DAILY_BUILD'
GROUP BY p.RunID, p.PeriodKey, p.ClosingSnapshotDate,
    m.MarketFilter, a.AudienceFilter, tr.TierCode
```

### 090-build-audience-trend

Uses the latest available audience snapshot in each calendar month within the selected period.

- Target: `RPT_UI_AudiencePeriod`
- Data action: **Append**
- External key: `416348EE-4079-4C06-A7A7-D74993833AD6`
- Source: [automation/090-build-audience-trend.sql](automation/090-build-audience-trend.sql)

```sql
/*
HERTZ | Reporting | 090-build-audience-trend
Target: RPT_UI_AudiencePeriod
Action: Append
*/
SELECT
    sd.RunID, sd.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|T=' + t.TierFilter AS ScopeKey,
    'MONTH:' + CAST(YEAR(sd.SnapshotDate) AS VARCHAR(4))
        + RIGHT('0' + CAST(MONTH(sd.SnapshotDate) AS VARCHAR(2)), 2) AS RowKey,
    'MONTH' AS RowType,
    CASE WHEN m.MarketFilter = 'ALL' THEN NULL ELSE m.MarketFilter END AS MarketCode,
    CASE WHEN t.TierFilter = 'ALL' THEN NULL ELSE t.TierFilter END AS MembershipTierCode,
    sd.SnapshotDate,
    CAST(NULL AS DATETIME) AS OpeningSnapshotDate,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS StoredCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'NON_MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS NonMemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'MARKETABLE' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MarketableCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningStoredCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningMemberCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningNonMemberCount
FROM (
    SELECT
        p.RunID, p.PeriodKey,
        YEAR(src.SnapshotDate) AS SnapshotYear,
        MONTH(src.SnapshotDate) AS SnapshotMonth,
        MAX(src.SnapshotDate) AS SnapshotDate
    FROM RPT_UI_Period p
    INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
    INNER JOIN RPT_Snap_Audience src
        ON src.SnapshotDate >= p.PeriodStart
       AND src.SnapshotDate <= p.ClosingSnapshotDate
    WHERE r.DashboardKey = 'HERTZ_EMEA'
      AND r.Status = 'BUILDING'
      AND p.Area = 'AUDIENCE'
      AND p.ReasonCode = 'DAILY_BUILD'
    GROUP BY p.RunID, p.PeriodKey, YEAR(src.SnapshotDate), MONTH(src.SnapshotDate)
) sd
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS TierFilter
    UNION ALL SELECT 'RG'
    UNION ALL SELECT 'PC'
    UNION ALL SELECT 'FG'
    UNION ALL SELECT 'PL'
    UNION ALL SELECT 'NM'
    UNION ALL SELECT 'UNKNOWN'
) t
LEFT JOIN RPT_Snap_Audience src
    ON src.SnapshotDate = sd.SnapshotDate
   AND (m.MarketFilter = 'ALL' OR src.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR src.AudienceType = a.AudienceFilter)
   AND (t.TierFilter = 'ALL' OR (src.AudienceType = 'MEMBER' AND src.MembershipTierCode = t.TierFilter))
WHERE a.AudienceFilter <> 'NON_MEMBER' OR t.TierFilter = 'ALL'
GROUP BY sd.RunID, sd.PeriodKey, sd.SnapshotDate,
    m.MarketFilter, a.AudienceFilter, t.TierFilter
```

### 100-build-acquisition-totals

Creates gross stored-subscriber acquisition totals and distinct normalised source counts for each scope.

- Target: `RPT_UI_AcquisitionPeriod`
- Data action: **Append**
- External key: `DEEEB661-CA15-4130-A231-EF685F7A24F6`
- Source: [automation/100-build-acquisition-totals.sql](automation/100-build-acquisition-totals.sql)

```sql
/*
HERTZ | Reporting | 100-build-acquisition-totals
Target: RPT_UI_AcquisitionPeriod
Action: Append
*/
SELECT
    p.RunID, p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter AS ScopeKey,
    'TOTAL' AS RowKey,
    'TOTAL' AS RowType,
    CAST(NULL AS VARCHAR(50)) AS SourceSystem,
    CAST(NULL AS VARCHAR(50)) AS SourceCode,
    CAST(COALESCE(SUM(src.SubscriberCount), 0) AS DECIMAL(18,0)) AS SubscriberCount,
    0 AS PageNumber,
    0 AS RowNumber,
    COUNT(DISTINCT CASE WHEN src.AcquisitionDate IS NOT NULL THEN
        RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))
            + '|'
            + RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))
        ELSE NULL END) AS SourceCount
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
LEFT JOIN RPT_Agg_AudienceAcquisition src
    ON src.AcquisitionDate >= p.PeriodStart
   AND src.AcquisitionDate < p.PeriodEndExclusive
   AND (m.MarketFilter = 'ALL' OR src.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR src.AudienceType = a.AudienceFilter)
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'ACQUISITION'
  AND p.ReasonCode = 'DAILY_BUILD'
GROUP BY p.RunID, p.PeriodKey, m.MarketFilter, a.AudienceFilter
```

### 110-build-acquisition-sources

Ranks source totals by count, then RowKey; pages contain 25 rows. Market scopes derive from source data, without a fixed market list.

- Target: `RPT_UI_AcquisitionPeriod`
- Data action: **Append**
- External key: `6C542B47-177B-476E-999A-31D14376D3C4`
- Source: [automation/110-build-acquisition-sources.sql](automation/110-build-acquisition-sources.sql)

```sql
/*
HERTZ | Reporting | 110-build-acquisition-sources
Target: RPT_UI_AcquisitionPeriod
Action: Append
*/
SELECT
    ranked.RunID, ranked.PeriodKey, ranked.ScopeKey, ranked.RowKey,
    'SOURCE' AS RowType,
    ranked.SourceSystem, ranked.SourceCode, ranked.SubscriberCount,
    CAST(FLOOR((ranked.RowNumber - 1) / 25.0) + 1 AS INT) AS PageNumber,
    ranked.RowNumber,
    ranked.SourceCount
FROM (
    SELECT base.*,
        ROW_NUMBER() OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
            ORDER BY base.SubscriberCount DESC, base.RowKey ASC
        ) AS RowNumber,
        COUNT(*) OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
        ) AS SourceCount
    FROM (
        SELECT
            p.RunID, p.PeriodKey,
            'M=' + CASE WHEN mf.IsAll = 1 THEN 'ALL' ELSE src.MarketCode END
                + '|A=' + CASE WHEN af.IsAll = 1 THEN 'ALL' ELSE src.AudienceType END AS ScopeKey,
            'S:' + RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))
            + '|'
            + RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN')))) AS RowKey,
            MIN(COALESCE(src.SourceSystem, 'UNKNOWN')) AS SourceSystem,
            MIN(COALESCE(src.SourceCode, 'UNKNOWN')) AS SourceCode,
            CAST(SUM(src.SubscriberCount) AS DECIMAL(18,0)) AS SubscriberCount
        FROM RPT_UI_Period p
        INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
        INNER JOIN RPT_Agg_AudienceAcquisition src
            ON src.AcquisitionDate >= p.PeriodStart
           AND src.AcquisitionDate < p.PeriodEndExclusive
        CROSS JOIN (SELECT 0 AS IsAll UNION ALL SELECT 1) mf
        CROSS JOIN (SELECT 0 AS IsAll UNION ALL SELECT 1) af
        WHERE r.DashboardKey = 'HERTZ_EMEA'
          AND r.Status = 'BUILDING'
          AND p.Area = 'ACQUISITION'
          AND p.ReasonCode = 'DAILY_BUILD'
          AND (mf.IsAll = 1 OR src.MarketCode <> 'UNKNOWN')
          AND (af.IsAll = 1 OR src.AudienceType <> 'UNKNOWN')
        GROUP BY
            p.RunID, p.PeriodKey,
            CASE WHEN mf.IsAll = 1 THEN 'ALL' ELSE src.MarketCode END,
            CASE WHEN af.IsAll = 1 THEN 'ALL' ELSE src.AudienceType END,
            UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN')))),
            UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))
    ) base
) ranked
```

### 120-publish-reporting-run

- Target: `RPT_UI_Run`
- Data action: **Update**
- External key: `f33b5c94-b49f-476e-9b7f-c16db9bcb238`

Validates the core reporting outputs and complete prepared insights before publishing the BUILDING run.

```html
<script runat="server">
/* Lightweight release checks, then publish the BUILDING run as READY. */
var CONFIG = {
    DASHBOARD_KEY: 'HERTZ_EMEA',
    DEFINITION_VERSION: 'ui_v2',
    RUN_DE: 'RPT_UI_Run',
    PERIOD_DE: 'RPT_UI_Period',
    JOB_STAGE_DE: 'RPT_UI_JobStage',
    EMAIL_DE: 'RPT_UI_EmailPeriod',
    INSIGHT_DE: 'RPT_UI_EmailInsight',
    MARKETS: ['ALL','BE','CZ','DE','ES','FR','GB','IT','LU','NL','NO','SE','SK'],
    AUDIENCE_DE: 'RPT_UI_AudiencePeriod',
    ACQUISITION_DE: 'RPT_UI_AcquisitionPeriod'
};
function stop(message) { throw new Error(message); }
function failRun(runID, message) {
    Platform.Function.UpdateData(
        CONFIG.RUN_DE,
        ['RunID', 'DashboardKey', 'Status'],
        [runID, CONFIG.DASHBOARD_KEY, 'BUILDING'],
        ['Status', 'CompletedAt', 'ErrorSummary'],
        ['FAILED', Platform.Function.Now(), String(message).substring(0, 500)]
    );
    stop(message);
}
function hasRows(deName, runID) {
    var rows = Platform.Function.LookupOrderedRows(deName, 1, 'RunID ASC', ['RunID'], [runID]) || [];
    return rows.length === 1;
}
/* Validate complete insight output before exposing this run.
   Three bounded period reads replace per-scope validation lookups. */
function checkEmailInsights(runID) {
    var periods = Platform.Function.LookupOrderedRows(
        CONFIG.PERIOD_DE, 4, 'PeriodKey ASC',
        ['RunID', 'Area'], [runID, 'EMAIL_BAU']
    ) || [];
    if (periods.length !== 3) { stop('Expected three email periods for insights.'); }
    var audiences = ['ALL', 'MEMBER', 'NON_MEMBER'], stages = ['ALL', 'PNT', 'RM'];
    var scopeCount = CONFIG.MARKETS.length * audiences.length * stages.length;
    var metricFields = ['Sends','Delivered','Bounces','UniqueOpens','UniqueClicks','Unsubscribes','Complaints'];
    var seenPeriods = {};
    function integer(value) {
        if (value === null || value === undefined || String(value) === '') { stop('Missing insight count.'); }
        var n = Number(value);
        if (!isFinite(n) || n < 0 || n > 9007199254740991 || Math.floor(n) !== n) { stop('Invalid insight count.'); }
        return n;
    }
    for (var p = 0; p < periods.length; p++) {
        var periodKey = String(periods[p].PeriodKey), periodType = String(periods[p].PeriodType);
        if ((periodType !== 'MONTH' && periodType !== 'QUARTER' && periodType !== 'YTD') || seenPeriods[periodType]) { stop('Invalid insight periods.'); }
        seenPeriods[periodType] = true;
        var totals = Platform.Function.LookupOrderedRows(
            CONFIG.EMAIL_DE, scopeCount + 1, 'ScopeKey ASC',
            ['RunID','PeriodKey','RowKey','RowType'], [runID,periodKey,'TOTAL','TOTAL']
        ) || [];
        if (totals.length !== scopeCount) { stop('Incomplete email totals for insights: ' + periodKey); }
        var totalByScope = {}, rowsByScope = {}, expectedScopes = {};
        for (var m = 0; m < CONFIG.MARKETS.length; m++) {
            for (var a = 0; a < audiences.length; a++) {
                for (var st = 0; st < stages.length; st++) {
                    expectedScopes['M='+CONFIG.MARKETS[m]+'|A='+audiences[a]+'|K=BAU|S='+stages[st]] = true;
                }
            }
        }
        for (var t = 0; t < totals.length; t++) {
            var totalScope = String(totals[t].ScopeKey);
            if (!expectedScopes[totalScope] || totalByScope[totalScope]) { stop('Invalid email scope for insights.'); }
            totalByScope[totalScope] = totals[t]; rowsByScope[totalScope] = [];
        }
        var insights = Platform.Function.LookupOrderedRows(
            CONFIG.INSIGHT_DE, scopeCount * 7 + 1, 'ScopeKey ASC, SortOrder ASC',
            ['RunID','PeriodKey'], [runID,periodKey]
        ) || [];
        if (insights.length > scopeCount * 7) { stop('Insight row budget exceeded.'); }
        for (var i = 0; i < insights.length; i++) {
            var scope = String(insights[i].ScopeKey);
            if (!totalByScope[scope]) { stop('Unexpected insight scope.'); }
            rowsByScope[scope].push(insights[i]);
        }
        for (var key in totalByScope) {
            if (!totalByScope.hasOwnProperty(key)) { continue; }
            var expectedTop = Math.min(5, integer(totalByScope[key].CampaignCount)), rows = rowsByScope[key], jobIDs = {};
            if (rows.length !== expectedTop + 2) { stop('Incomplete insight rows: ' + periodKey + ' / ' + key); }
            for (var n = 0; n < rows.length; n++) {
                var row = rows[n], sortOrder = integer(row.SortOrder);
                if (n < expectedTop) {
                    if (String(row.RowType) !== 'TOP_SEND' || String(row.RowKey) !== 'TOP:'+(n+1) || sortOrder !== n+1) { stop('Invalid prepared send rank.'); }
                    var jobKey = 'J:' + integer(row.JobID);
                    if (jobIDs[jobKey]) { stop('Duplicate ranked send.'); } jobIDs[jobKey] = true;
                    if (row.SendDate === null || row.SendDate === undefined || !String(row.EmailName || '')) { stop('Missing ranked send details.'); }
                } else {
                    var stage = n === expectedTop ? 'PNT' : 'RM';
                    if (String(row.RowType) !== 'STAGE' || String(row.RowKey) !== 'STAGE:'+stage || String(row.SendStage) !== stage || sortOrder !== (stage === 'PNT' ? 6 : 7)) { stop('Invalid prepared stage row.'); }
                    var sourceKey = key.substring(0,key.lastIndexOf('|S=')+3) + stage;
                    var sourceTotal = totalByScope[sourceKey];
                    for (var f = 0; f < metricFields.length; f++) {
                        var field = metricFields[f];
                        if (integer(row[field]) !== integer(sourceTotal[field])) { stop('Prepared stage total mismatch: ' + field); }
                    }
                }
            }
        }
    }
}

var runs = Platform.Function.LookupOrderedRows(
    CONFIG.RUN_DE, 2, 'StartedAt DESC',
    ['DashboardKey', 'Status'], [CONFIG.DASHBOARD_KEY, 'BUILDING']
) || [];
if (runs.length !== 1) { stop('Expected exactly one BUILDING reporting run.'); }
var run = runs[0];
if (String(run.DefinitionVersion) !== CONFIG.DEFINITION_VERSION) {
    failRun(run.RunID, 'Reporting definition version mismatch.');
}
if (!hasRows(CONFIG.PERIOD_DE, run.RunID)) {
    failRun(run.RunID, 'No reporting periods were created.');
}
var bauJobs = Platform.Function.LookupOrderedRows(
    CONFIG.JOB_STAGE_DE, 50, 'JobID ASC', ['SendKind'], ['BAU']
) || [];
var hasEligibleBauJob = false;
for (var i = 0; i < bauJobs.length; i++) {
    var hasSummary = String(bauJobs[i].HasSummary).toLowerCase();
    if (hasSummary === 'true' || hasSummary === '1') {
        hasEligibleBauJob = true;
        break;
    }
}
if (!hasEligibleBauJob) { failRun(run.RunID, 'No eligible BAU Hertz jobs were staged.'); }
if (!hasRows(CONFIG.EMAIL_DE, run.RunID)) {
    failRun(run.RunID, 'No email reporting rows were created.');
}
if (!hasRows(CONFIG.AUDIENCE_DE, run.RunID)) {
    failRun(run.RunID, 'No audience reporting rows were created.');
}
if (!hasRows(CONFIG.ACQUISITION_DE, run.RunID)) {
    failRun(run.RunID, 'No acquisition reporting rows were created.');
}
try {
    checkEmailInsights(run.RunID);
} catch (insightError) {
    failRun(run.RunID, 'Email insights validation | ' + String(insightError));
}
var updated = Platform.Function.UpdateData(
    CONFIG.RUN_DE,
    ['RunID', 'DashboardKey', 'Status'],
    [run.RunID, CONFIG.DASHBOARD_KEY, 'BUILDING'],
    ['Status', 'CompletedAt', 'ErrorSummary'],
    ['READY', Platform.Function.Now(), '']
);
if (Number(updated) !== 1) { stop('Could not publish the reporting run.'); }
</script>
```

### 130-cleanup-reporting-runs

- Target: `Seven run-based UI DEs`
- Data action: **Update / delete**
- External key: `Existing cleanup activity key`

Preserves the latest three READY runs, removes obsolete run data including EmailInsight, and retains failed-run records for diagnosis.

```html
<script runat="server">
Platform.Load('Core', '1');
/*
Retain the latest three READY runs.
Remove failed-run data after seven days and retain failure records for 30 days.
Run only after 120-publish-reporting-run.
*/
var CONFIG = {
    DASHBOARD_KEY: 'HERTZ_EMEA',
    RUN_DE: 'RPT_UI_Run',
    KEEP_READY: 3,
    FAILED_DATA_DAYS: 7,
    FAILED_LOG_DAYS: 30,
    MAX_RUNS_PER_REFRESH: 3,
    DATA_DES: [
        'RPT_UI_EmailPeriod',
        'RPT_UI_Campaign',
        'RPT_UI_EmailInsight',
        'RPT_UI_AudiencePeriod',
        'RPT_UI_AcquisitionPeriod',
        'RPT_UI_Period'
    ]
};
function stop(message) { throw new Error(message); }
function lookup(de, limit, order, names, values) {
    return Platform.Function.LookupOrderedRows(de, limit, order, names, values) || [];
}
function ageDays(value) {
    if (value === null || value === undefined || String(value) === '') {
        stop('Missing completion date on a failed reporting run.');
    }
    Platform.Variable.SetValue('@hertzCleanupDate', value);
    var expression = '%' + '%=DateDiff(@hertzCleanupDate, Now(), "D")=%' + '%';
    var raw = String(Platform.Function.TreatAsContent(expression));
    if (!/^-?[0-9]+$/.test(raw)) { stop('Could not calculate reporting run age.'); }
    return Number(raw);
}
function purgeData(runID) {
    var operation = 'Starting payload cleanup';
    try {
        for (var d = 0; d < CONFIG.DATA_DES.length; d++) {
            var de = CONFIG.DATA_DES[d];
            operation = 'DeleteData from ' + de + ' by RunID';
            var rawDeleted = Platform.Function.DeleteData(
                de, ['RunID'], [runID]
            );
            var deleted = Number(rawDeleted);
            if (rawDeleted === null || rawDeleted === undefined ||
                !isFinite(deleted) || deleted < 0) {
                stop('Unexpected DeleteData result: ' + String(rawDeleted));
            }
            operation = 'Verify deletion from ' + de + ' by RunID';
            if (lookup(de, 1, 'RunID ASC', ['RunID'], [runID]).length > 0) {
                stop('Cleanup left rows in ' + de +
                    '. DeleteData returned ' + String(rawDeleted) + '.');
            }
        }
    } catch (error) {
        var details = String(error);
        try { details += ' | ' + Stringify(error); } catch (serialisationError) {}
        var message = '130 cleanup | RunID=' + runID + ' | ' + operation + ' | ' + details;
        try {
            Platform.Function.UpdateData(
                CONFIG.RUN_DE,
                ['RunID', 'DashboardKey', 'Status'],
                [runID, CONFIG.DASHBOARD_KEY, 'PURGING'],
                ['ErrorSummary'], [message.substring(0, 4000)]
            );
        } catch (loggingError) {
            message += ' | Could not save ErrorSummary: ' + String(loggingError);
        }
        stop(message);
    }
}
function changeStatus(runID, oldStatus, newStatus) {
    var changed = Platform.Function.UpdateData(
        CONFIG.RUN_DE,
        ['RunID', 'DashboardKey', 'Status'],
        [runID, CONFIG.DASHBOARD_KEY, oldStatus],
        ['Status'], [newStatus]
    );
    if (Number(changed) !== 1) { stop('Could not update cleanup status.'); }
}
function removeRun(runID, status) {
    var eligible = lookup(
        CONFIG.RUN_DE, 1, 'RunID ASC',
        ['RunID', 'DashboardKey', 'Status'],
        [runID, CONFIG.DASHBOARD_KEY, status]
    );
    if (eligible.length !== 1) {
        stop('Reporting run is not eligible for control-record removal.');
    }
    var deleted = Platform.Function.DeleteData(
        CONFIG.RUN_DE, ['RunID'], [runID]
    );
    if (Number(deleted) !== 1) {
        stop('Could not remove reporting run record.');
    }
}

var building = lookup(
    CONFIG.RUN_DE, 1, 'StartedAt DESC',
    ['DashboardKey', 'Status'], [CONFIG.DASHBOARD_KEY, 'BUILDING']
);
if (building.length > 0) { stop('Cleanup cannot run while a reporting run is BUILDING.'); }
var latest = lookup(
    CONFIG.RUN_DE, 1, 'StartedAt DESC, RunID DESC',
    ['DashboardKey'], [CONFIG.DASHBOARD_KEY]
);
if (latest.length !== 1 || String(latest[0].Status) !== 'READY') {
    stop('The latest reporting build has not been published successfully.');
}
var ready = lookup(
    CONFIG.RUN_DE, CONFIG.KEEP_READY, 'CompletedAt DESC, RunID DESC',
    ['DashboardKey', 'Status'], [CONFIG.DASHBOARD_KEY, 'READY']
);
var protectedIDs = {};
for (var i = 0; i < ready.length; i++) {
    protectedIDs['R:' + String(ready[i].RunID)] = true;
}
var runs = lookup(
    CONFIG.RUN_DE, 2000, 'StartedAt ASC, RunID ASC',
    ['DashboardKey'], [CONFIG.DASHBOARD_KEY]
);
if (runs.length >= 2000) { stop('Run history has reached the cleanup lookup limit.'); }
var processed = 0;
for (var j = 0; j < runs.length && processed < CONFIG.MAX_RUNS_PER_REFRESH; j++) {
    var run = runs[j];
    var runID = String(run.RunID);
    var status = String(run.Status);
    if (protectedIDs['R:' + runID] || runID === String(latest[0].RunID)) { continue; }
    if (status === 'READY' || status === 'PURGING') {
        if (status === 'READY') { changeStatus(runID, 'READY', 'PURGING'); }
        purgeData(runID);
        removeRun(runID, 'PURGING');
        processed++;
    } else if (status === 'FAILED') {
        var age = ageDays(run.CompletedAt);
        if (age >= CONFIG.FAILED_DATA_DAYS) {
            purgeData(runID);
            if (age >= CONFIG.FAILED_LOG_DAYS) {
                removeRun(runID, 'FAILED');
            } else {
                changeStatus(runID, 'FAILED', 'FAILED_CLEAN');
            }
            processed++;
        }
    } else if (status === 'FAILED_CLEAN' && ageDays(run.CompletedAt) >= CONFIG.FAILED_LOG_DAYS) {
        purgeData(runID);
        removeRun(runID, 'FAILED_CLEAN');
        processed++;
    }
}
</script>
```

## Salesforce references

- [LookupOrderedRows](https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/ssjs_platformDataExtensionLookupOrderedRows.html): ordered native DE lookup; maximum 2,000 returned rows.
- [DeleteData](https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/ssjs_platformDataExtensionDeleteData.html): filtered row deletion and timeout/batching guidance.
- [AMPscript DeleteData](https://developer.salesforce.com/docs/marketing/marketing-cloud-ampscript/references/mc-ampscript-data-extension/mc-ampscript-reference-data-extension-delete-data.html): illustrates alternative matches for multiple field/value pairs; do not infer an AND restriction for the SSJS wrapper without verification.
- [Data extension retention policies](https://help.salesforce.com/s/articleView?id=sf.mc_cab_manage_data_retention_policy.htm&language=en_US&type=5): age-based retention options.
- [SFMC system time](https://developer.salesforce.com/docs/marketing/marketing-cloud-ampscript/references/mc-ampscript-date-time/mc-ampscript-reference-date-time-system-date-to-local-date.html): fixed UTC-6 without daylight saving adjustment.
- [FormatDate](https://developer.salesforce.com/docs/marketing/marketing-cloud-ampscript/references/mc-ampscript-date-time/mc-ampscript-reference-date-time-format-date.html): explicit custom date/time formatting.
- [Intl.DateTimeFormat options](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat): explicit IANA time zone and time-zone label formatting.
