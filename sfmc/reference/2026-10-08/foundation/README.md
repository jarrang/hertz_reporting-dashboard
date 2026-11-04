# Reporting Foundation: CZ/SK corrections

Updated 8 October 2026. Rob confirmed that the automation worked as intended following the staged revision. Individual activity durations and detailed count reconciliation were not supplied. The preceding combined 5.6 was reported running for almost 30 minutes on 7 October. That direct version is superseded by the staged implementation below. Completion or a timeout of the earlier run has not yet been confirmed. These are reviewable replacements, not confirmation of deployment. Reporting Foundation runs before Daily Dashboard Refresh.

## Findings

The supplied 5.5 Stored Audience and 5.7 Audience Acquisition queries explicitly restrict CUST_CTRY_CD to the original ten markets (with sv as an SE alias). Neither list includes cz or sk. The latest reported snapshot contained those ten markets only, without CZ, CS, SK or UNKNOWN rows. Retained acquisition data also contained those ten markets only. The country filters explain the absence of CZ/SK foundation rows even if source records exist.

The original 5.6 reads ent.scheck_EMEA_MEMBER_status_Active and ent.scheck_EMEA_NON_status_Active. Rob supplied all four builders: the member/non-member prefilters exclude cz/cs/sk, require BRAND=hertz, EMAIL_OPT_IN=1 and EMAIL_OPT_OUT=0, and split on LYLTY_MEMBER_NUM IS NOT NULL/IS NULL. Each Active activity then joins ent._ListSubscribers on CUST_EMAIL_ADDR=SubscriberKey, ListID=146 and Status=active. This confirms the upstream reason for the missing CZ/SK marketable rows. Exact supplied builders are preserved in SOURCE-BAU-Audience-Builders.sql for reference only; do not execute that combined file as an activity.

## Source check

Run each of DIAGNOSTIC-01-Stored-Countries.sql, DIAGNOSTIC-02-Marketable-Member-Countries.sql and DIAGNOSTIC-03-Marketable-Nonmember-Countries.sql separately in Query Studio. Each returns matching raw country codes and counts for one source. Missing rows mean no matching CZ/CS/SK rows in that source. scheck is restricted to BRAND=hertz; the Active DE checks preserve the same scope used by 5.6. Country-code matching is normalised for this diagnostic only. The earlier combined COUNT(CASE)/UNION diagnostic triggered Query Studio error saving the query field, reporting square brackets despite no square brackets in the supplied SQL. These simplified queries remove conditional aggregates and UNION; the exact cause of the earlier error has not been established. The replacements preserve source-record counting and the supplied consent/publication eligibility conditions. They add cz, cs and sk to the two existing allowlists and map cs to CZ in every relevant SELECT and GROUP BY expression, following Rob's confirmation that cs is a source mistake for cz. This is a reporting transformation; it does not modify ent.scheck or other customer audience records.

Rob confirmed that CS means CZ in this source. The dashboard's Czech market key remains CZ. The diagnostic found 28,101 cz records, 207 cs records and 10,478 sk records in Hertz scheck. Combined Czech stored count is 28,308 at the time of that check. Both Active source DE checks returned no CZ/CS/SK rows. The supplied prefilters confirm their country exclusion. The replacement 5.6 calculates eligibility directly from scheck instead of requiring these sending audiences to include CZ/SK.

## Activities

| Activity | External key | Target | Action | Change |
|---|---|---|---|---|
| RPT - 5.5 - Snap - Audience - Stored | rpt_q_5_5_snap_audience_stored | RPT_Snap_Audience | Update | Add cz, cs and sk to country list; output/group cs as CZ |
| RPT - 5.6a - Stage Marketable Candidates | New activity; key not supplied | RPT_Stage_MarketableCandidate | Overwrite | Narrow consent-eligible rows from scheck, including CZ/CS/SK |
| RPT - 5.6b - Stage Marketable Active Keys | New activity; key not supplied | RPT_Stage_MarketableActiveKey | Overwrite | Distinct candidate keys active on publication list 146 |
| RPT - 5.6 - Snap - Audience - Marketable | rpt_q_5_6_snap_audience_marketable | RPT_Snap_Audience | Update | Aggregate the two reporting stages only |
| RPT - 5.7 - Agg - Audience Acquisition | 7CD5FFF3-5AA2-497D-AB86-C50AB385B42B | RPT_Agg_AudienceAcquisition | Update | Add cz, cs and sk; map cs to CZ; retain daily three-day window |
| One-off CZ/SK acquisition backfill | New activity; key not supplied | RPT_Agg_AudienceAcquisition | Update | CZ/SK including the cs alias, from 21 September 2026 through execution time |

All three existing activities are in Query/Jarrang/Reporting/Reporting Foundation. Full replacements are the matching RPT-5.x SQL files in this folder. Do not change the existing targets or their Update action. Foundation schemas/primary keys have not been supplied; no new schema is invented here. HERTZ_EMEA_V1 remains the existing foundation definition value; ui_v2 is the separate dashboard definition.

## Staged marketable source (5.6a, 5.6b, 5.6)

The single-query 5.6 from the preceding ZIP took almost 30 minutes in Rob's account. It scanned all qualifying stored records, joined a global DISTINCT of active list 146 keys and then evaluated consent inside the aggregate. Runtime evidence shows it is unsuitable here; the exact execution-plan bottleneck is unavailable. It is replaced by three sequential activities that materialise consent filtering before the list join, then publish from small reporting stages. No direct-query fallback is included.

All audience populations retain ent.scheck as their base. List 146 remains an external eligibility source. 5.6a requires BRAND=hertz, EMAIL_OPT_IN=1, EMAIL_OPT_OUT=0 and the reporting country list including cz/cs/sk; it maps cs to CZ and sv to SE, applies the original NULL-based membership split and tier rules, and carries only four columns. It also appends one NULL-key seed row per current STORED snapshot group from successful 5.5; these tiny seed rows enable zero output without joining list status against the full stored population. It intentionally keeps duplicate source records. 5.6b joins distinct candidate keys to ent._ListSubscribers, requiring ListID=146 and Status=active, using the confirmed CUST_EMAIL_ADDR=SubscriberKey relationship. GROUP BY returns exactly one row per active key, preventing duplicate list matches multiplying counts. Final 5.6 counts candidate records with a matching active key and writes MARKETABLE rows to RPT_Snap_Audience using Update. NULL-key seeds contribute zero.

No separate All Subscribers status check is present in the supplied builders; none is added. Upcoming-reservation suppression remains downstream of the original Active audiences and outside this marketable definition. Current source/list state is read daily rather than relying on the last refresh of the sending DEs. The original BAU builders are evidence only and remain unchanged.

### Two new reporting data extensions

Create these in the reporting business unit alongside the Foundation DEs, with identical Name and External Key. They are non-sendable reporting staging DEs. Disable built-in retention; each is overwritten on a successful daily refresh. No default values are required.

**RPT_Stage_MarketableCandidate**

| Field | Type | Length | Primary key | Nullable |
|---|---|---|---|---|
| SubscriberKey | Text | 254 | No | Yes |
| MarketCode | Text | 10 | No | No |
| AudienceType | Text | 12 | No | No |
| MembershipTierCode | Text | 20 | No | No |

Do not make SubscriberKey a primary key here: one email can occur in multiple source records and groups. Text(254) follows the SubscriberKey join; do not truncate or transform email values. The existing reporting tier width is retained.

**RPT_Stage_MarketableActiveKey**

| Field | Type | Length | Primary key | Nullable |
|---|---|---|---|---|
| SubscriberKey | Text | 254 | Yes | No |

### Activity order

After existing 5.5 Stored, run 5.6a (Overwrite candidates), then 5.6b (Overwrite active keys), then existing 5.6 (Update snapshots), then 5.7 Acquisition. Put each query in a separate sequential automation step, not parallel activities in the same step. Both new stages must succeed in the same refresh before publishing 5.6. Do not run final 5.6 on its own because it could publish stale staging data. Wait for the earlier long-running execution to finish, fail or be stopped before editing and rerunning; avoid overlapping executions.

This changes only reporting activities. Overwrite applies exclusively to the two new named staging DEs, never to RPT_Snap_Audience or customer audiences. Step 130 does not touch them; their refresh overwrites maintain them. No subscriber or publication status is updated.

### Zero counts and validation

Final 5.6 emits zero for every current STORED group without eligible records, using the NULL-key seed rows. This preserves the zero behaviour of the superseded query without its full stored-population join. Seeds cannot match active keys. A group already present on the same snapshot date is therefore reset to zero if its last consent-eligible record loses eligibility. The procedure depends on 5.5 completing before 5.6a. Whole groups removed from the underlying stored source require separate reconciliation of 5.5's existing Update behaviour; no whole-DE overwrite or historical snapshot deletion is proposed.

Actual three-query logic passed local fixtures for consent flags, list/key/status matching, country aliases, NULL membership semantics, tiers, duplicate source and list rows, NULL emails, stored-group date/population filtering, seed rows and zero counts when no consent-eligible candidate remains. Rob confirmed a successful automation run on 8 October 2026. Individual activity durations remain unreported, so no exact runtime improvement is claimed. Staging does not guarantee every future query completes within the platform limit; monitor the activity durations. If 5.6a itself is too slow, it identifies the source filtering as the next operation needing segmentation; do not revert to the combined join. Leave CloudPages and UI automation schemas unchanged.

Salesforce guidance: [Optimizing a SQL Query Activity](https://help.salesforce.com/s/articleView?id=Marketing-Cloud-Best-Practices-for-Optimizing-Query-Activity-Performance&language=en_US&type=1) documents the 30-minute timeout, narrow field selection and splitting large queries into intermediate stages.

## Acquisition history

Saving the daily 5.7 fix only processes the rolling last three days. It will not fill previously excluded records from earlier dates. ONE-OFF-CZ-SK-Acquisition-Backfill.sql is a separate one-off SQL Query activity targeting RPT_Agg_AudienceAcquisition with action Update. It includes cz/cs/sk source rows, outputs only CZ/SK markets, and starts 21 September 2026 to match the earliest dates in the supplied retained acquisition results. Do not add it to the daily workflow, and do not change the daily 5.7 window permanently.

The backfill can count only records still present in ent.scheck using the existing creation-date, membership and source rules. It cannot reconstruct deleted records, historical membership state or earlier audience snapshots. The 21 September start does not imply complete year-to-date source coverage.

## Run order and validation

1. Wait for the earlier execution to end. Create the two reporting staging DEs above and add 5.6a and 5.6b as separate sequential steps before existing 5.6.
2. Save 5.6a, 5.6b and the full replacement 5.6, and validate all three. Keep existing 5.5/5.7 country fixes, targets and Update actions.
3. Run Reporting Foundation in order 5.5, 5.6a, 5.6b, 5.6, 5.7. Record the three marketable activities' durations and confirm successful completion before refreshing the UI.
4. Run the one-off acquisition backfill after the relevant sources and daily activities are refreshed.
5. Run DIAGNOSTIC-04-Latest-CZ-SK-Snapshot.sql in Query Studio to check latest Stored and Marketable rows. Also recheck RPT_Agg_AudienceAcquisition by MarketCode. Marketable CZ/SK can legitimately be zero if no records pass consent and active list 146 requirements.
6. Run the complete Daily Dashboard Refresh automation, beginning at 010, so the UI receives a new READY run.
7. Verify stored, marketable and acquisition figures separately. Old audience snapshot dates remain unfilled; do not backdate today's audience counts.

## Email reporting remains separate

The supplied event extracts, Dim Job and JobSummary activities contain no market allowlist. Dim Job processes jobs created within 35 days; JobSummary selects jobs picked up within 45 days and events within 46 days. Thus no country-list patch to those activities is justified by this investigation. The naming diagnostic against RPT_Dim_Job returned no Czech/Slovak matches. The native _Job comparison is still needed to distinguish collection-window gaps from no matching jobs or naming variations. Dashboard 030 currently recognises _EUCZ_ and _EUSK_, not _EUCS_. A change to that naming convention requires evidence of actual job names.

No live activity or DE has been modified by preparing this package.
