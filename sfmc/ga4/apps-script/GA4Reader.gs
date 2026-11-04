/** Read one GA4 reporting date; used by the production daily controller. */
function testGa4ReadOnly(reportDate) {
  const date = reportDate || '2026-10-01';
  const metrics = [
    'sessions', 'engagedSessions', 'screenPageViews', 'transactions',
    'purchaseRevenue', 'averagePurchaseRevenue', 'ecommercePurchases', 'keyEvents'
  ];
  const report = AnalyticsData.Properties.runReport({
    dateRanges: [{startDate: date, endDate: date}],
    dimensions: [{name: 'date'}, {name: 'sessionManualCampaignName'}],
    metrics: metrics.map(name => ({name: name})),
    dimensionFilter: {andGroup: {expressions: [
      {filter: {fieldName: 'sessionDefaultChannelGroup', stringFilter: {
        matchType: 'EXACT', value: 'Email', caseSensitive: true
      }}},
      {filter: {fieldName: 'sessionManualCampaignName', stringFilter: {
        matchType: 'CONTAINS', value: 'H_EU', caseSensitive: true
      }}}
    ]}},
    orderBys: [{dimension: {dimensionName: 'sessionManualCampaignName'}}],
    limit: 10000,
    returnPropertyQuota: true
  }, 'properties/269495691');

  const metadata = report.metadata || {};
  const rows = report.rows || [];
  const check = (passed, message) => { if (!passed) throw new Error(message); };
  check(metadata.currencyCode === 'USD', 'Unexpected reporting currency.');
  check(metadata.timeZone === 'America/New_York', 'Unexpected property time zone.');
  check(!(metadata.samplingMetadatas || []).length, 'Report is sampled.');
  check(!metadata.subjectToThresholding, 'Report is subject to thresholding.');
  check(!metadata.dataLossFromOtherRow, 'Report has data loss from the other row.');
  check(!(metadata.dataTruncationReasons || []).length, 'Report is truncated.');
  check(!((metadata.schemaRestrictionResponse || {}).activeMetricRestrictions || []).length,
    'Report has restricted metrics.');
  check(!metadata.emptyReason, 'Report has an empty-result warning.');
  check(Number.isSafeInteger(Number(report.rowCount)) &&
    Number(report.rowCount) === rows.length, 'Not all report rows were returned.');
  check(rows.length > 0, 'No rows returned for this previously populated test date.');
  check(JSON.stringify((report.dimensionHeaders || []).map(h => h.name)) ===
    JSON.stringify(['date', 'sessionManualCampaignName']), 'Unexpected dimensions.');
  check(JSON.stringify((report.metricHeaders || []).map(h => h.name)) ===
    JSON.stringify(metrics), 'Unexpected metrics.');

  const totals = Object.fromEntries(metrics.map(name => [name, 0]));
  const keys = new Set();
  rows.forEach(row => {
    check((row.dimensionValues || []).length === 2 &&
      (row.metricValues || []).length === metrics.length, 'Invalid row structure.');
    const reportDate = row.dimensionValues[0].value;
    const campaign = row.dimensionValues[1].value;
    check(reportDate === date.replace(/-/g, ''), 'Unexpected reporting date.');
    check(typeof campaign === 'string' && campaign.includes('H_EU') &&
      campaign.length <= 300, 'Invalid campaign identifier.');
    const key = reportDate + '|' + campaign.toLowerCase();
    check(!keys.has(key), 'Duplicate campaign/date key.');
    keys.add(key);
    row.metricValues.forEach((metric, index) => {
      check(typeof metric.value === 'string' && metric.value.trim() !== '' &&
        Number.isFinite(Number(metric.value)), 'Invalid numeric metric.');
      const value = Number(metric.value);
      if ([0, 1, 2, 3, 6].includes(index)) {
        check(Number.isSafeInteger(value) && value >= 0, 'Invalid count metric.');
      }
      if (metrics[index] !== 'averagePurchaseRevenue') totals[metrics[index]] += value;
    });
  });
  delete totals.averagePurchaseRevenue;
  totals.purchaseRevenue = totals.purchaseRevenue.toFixed(2);
  totals.keyEvents = totals.keyEvents.toFixed(6);
  const summary = {
    qualityChecksPassed: true,
    reportDate: date,
    rowsReturned: rows.length,
    currency: metadata.currencyCode,
    timeZone: metadata.timeZone,
    rowSums: totals
  };
  console.log(JSON.stringify(summary, null, 2));
  return {summary: summary, rows: rows};
}
