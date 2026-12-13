const ga4CsvHeaders = [
  'GA4 match status',
  ...ga4CampaignColumns.map(([label,, format]) => 'GA4 ' + label.toLowerCase() + (format === ga4Money ? ' (USD)' : ''))
];
const ga4CsvUsd = new Intl.NumberFormat('en-GB', {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function ga4CsvValues(row) {
  const {
    status,
    values
  } = ga4Performance(row);
  return [status, ...values.map((value, i) => {
    if (value === null) return '';
    // Round USD as in the dialogue and retain fractional key events at source precision.
    return ga4CampaignColumns[i][2] === ga4Money ? Number(ga4CsvUsd.format(value)) : value;
  })];
}

function exportRows(data = report) {
  const context = exportContext(data);
  const header = [
    ...contextHead,
    'JobID',
    'Email name',
    'Send date',
    'Market',
    'Audience',
    'Send stage',
    ...METRICS.map(m => m[0]),
    ...ga4CsvHeaders
  ];
  return [
    header,
    ...data.campaigns.map(r => [
      ...context,
      r.JobID,
      r.EmailName,
      r.SendDate,
      r.MarketCode,
      r.AudienceType,
      r.SendStage,
      ...emailValues(r),
      ...ga4CsvValues(r)
    ])
  ];
}
