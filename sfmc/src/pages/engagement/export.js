function exportResults() {
  if (!report.selected) return;
  const header = [
    'Report period',
    'Row type',
    'Snapshot date',
    'Market',
    'Audience',
    'Selected signal mask',
    'Selected signals',
    'Marketable BAU',
    'Matching',
    'Engagement rate %',
    'No matching signal',
    'Other signals only',
    'Sent no activity',
    'Insufficient history',
    'Sent last 180 days',
    'Opened last 180 days',
    'Clicked last 180 days',
    'Rented last 12 months',
    'Upcoming reservation'
  ];
  const rows = [header];
  function add(row, type) {
    const s = summarise(row, mask);
    rows.push([
      report.period.PeriodKey,
      type,
      row.date,
      row.market,
      row.audience,
      mask,
      selectionLabel(),
      s.total,
      s.matching,
      s.rate === null ? '' : (s.rate * 100).toFixed(2),
      s.noMatch,
      s.other,
      s.unengaged,
      s.insufficient,
      s.sent,
      ...s.signalCounts
    ]);
  }
  add(report.selected, 'TOTAL');
  report.trend.forEach(r => add(r, 'DAY'));
  report.totals.filter(r => r.market !== 'ALL' && r.audience === report.filters.audience).forEach(r => add(r, 'MARKET'));
  report.totals.filter(r => r.market === report.filters.market && r.audience !== 'ALL').forEach(r => add(r, 'AUDIENCE'));
  const url = URL.createObjectURL(new Blob([csvText(rows)], {
      type: 'text/csv;charset=utf-8;'
    })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'Hertz-engagement-' + report.period.PeriodKey + '-' + report.filters.market + '-' + report.filters.audience + '-signals-' + mask + '.csv';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
