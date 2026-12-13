// Database and Audience Health both use the closing snapshot. Acquisition has a different area.
function audienceRow(row) {
  return {
    RowKey: String(row.RowKey),
    MarketCode: String(row.MarketCode || ''),
    MembershipTierCode: String(row.MembershipTierCode || ''),
    SnapshotDate: date(row.SnapshotDate),
    StoredCount: count(row.StoredCount),
    MemberCount: count(row.MemberCount),
    NonMemberCount: count(row.NonMemberCount),
    MarketableCount: count(row.MarketableCount)
  };
}
// Acquisition requires the matching audience snapshot from the same period.
var ap = page === 'database' ? selected : one(config.de.period, 'PeriodKey ASC', [['RunID', runID], ['Area', 'AUDIENCE'], ['PeriodKey', periodKey]]);
if (String(ap.CoverageStatus) !== 'COMPLETE') {
  fail('AUDIENCE_UNAVAILABLE');
}
payload.audiencePeriod = periodRow(ap);
var audienceScope = 'M=' + market + '|A=' + audience + '|T=' + tier;
payload.audienceTotal = audienceRow(one(config.de.audience, 'RowKey ASC', scoped(audienceScope, [['RowKey', 'TOTAL']])));
