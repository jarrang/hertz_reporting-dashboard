function exportRows() {
  const context = exportContext(report);
  const records = [
    ['TOTAL', 'Selected database', report.audienceTotal],
    ...marketRowsForView().filter(() => report.filters.market === 'ALL').map(r => ['MARKET', MARKETS[r.MarketCode] || r.MarketCode, r]),
    ...report.tiers.map(r => ['TIER', TIERS[r.MembershipTierCode] || r.MembershipTierCode, r]),
    ...report.snapshots.map(r => ['MONTH', 'Monthly snapshot', r])
  ];
  return [
    [
      ...contextHead,
      'Population filter',
      'Row type',
      'Row label',
      'Market code',
      'Membership tier',
      'Snapshot date',
      'Selected population count',
      'Stored',
      'Stored members',
      'Stored non-members',
      'Marketable',
      'Non-marketable',
      'Marketable %',
      'Marketable members (total only)',
      'Marketable non-members (total only)'
    ],
    ...records.map(([type, label, r]) => [
      ...context,
      report.filters.population,
      type,
      label,
      r.MarketCode,
      r.MembershipTierCode,
      r.SnapshotDate,
      selectedCount(r),
      r.StoredCount,
      r.MemberCount,
      r.NonMemberCount,
      r.MarketableCount,
      nonMarketable(r),
      percentage(marketableRate(r)),
      type === 'TOTAL' ? report.marketableComposition?.MemberCount : null,
      type === 'TOTAL' ? report.marketableComposition?.NonMemberCount : null
    ])
  ];
}
