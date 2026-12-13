const contextHead = [
  'Reporting period',
  'Period start',
  'Data through',
  'Market filter',
  'Audience filter',
  'Send-stage filter',
  'Tier filter',
  'Last refreshed (UK)'
];

function exportContext(data) {
  return [
    data.period.PeriodKey,
    data.period.PeriodStart,
    data.period.DataThrough,
    data.filters.market,
    data.filters.audience,
    data.filters.stage,
    data.filters.tier,
    fmtRun(data.run.CompletedAtISO)
  ];
}

const percentage = value => value === null || value === undefined ? '' : (value * 100).toFixed(4);

function exportResults() {
  const url = URL.createObjectURL(new Blob([csvText(exportRows())], {
    type: 'text/csv;charset=utf-8'
  }));
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFilename();
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportFilename(all = false) {
  const {
    page,
    filters,
    period,
    pagination
  } = report;
  const parts = ['Hertz', page, period.PeriodKey, filters.market, filters.audience];
  if (page === 'database') parts.push(filters.tier, filters.population);
  if (page === 'campaigns' || page === 'overview') parts.push(filters.stage);
  if (all) parts.push('all');
  else if (pagination) parts.push('page', pagination.page);
  return parts.join('-') + '.csv';
}
