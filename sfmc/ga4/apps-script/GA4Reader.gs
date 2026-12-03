/** Read one GA4 reporting date. Uses GA4 only and returns the rows for upload. */
function testGa4ReadOnly(reportDate) {
  const date = reportDate || '2026-10-01';
  const dateValue = date.replace(/-/g, '');
  const property = 'properties/269495691';
  const campaignDimension = 'sessionManualCampaignName';
  const metrics = [
    'sessions', 'engagedSessions', 'screenPageViews', 'transactions',
    'purchaseRevenue', 'averagePurchaseRevenue', 'ecommercePurchases', 'keyEvents'
  ];
  const countIndexes = [0, 1, 2, 3, 6];

  function check(passed, message) {
    if (!passed) throw new Error(date + ': ' + message);
  }

  function readReport(dimensions, campaignFilter, orderBys) {
    const request = {
      dateRanges: [{startDate: date, endDate: date}],
      dimensions: dimensions.map(name => ({name: name})),
      metrics: metrics.map(name => ({name: name})),
      dimensionFilter: {andGroup: {expressions: [
        {filter: {
          fieldName: 'sessionDefaultChannelGroup',
          stringFilter: {matchType: 'EXACT', value: 'Email', caseSensitive: true}
        }},
        {filter: campaignFilter}
      ]}},
      limit: 10000,
      returnPropertyQuota: true
    };

    if (orderBys) request.orderBys = orderBys;

    const report = AnalyticsData.Properties.runReport(request, property);
    const metadata = report.metadata || {};
    const rows = report.rows || [];

    check(metadata.currencyCode === 'USD', 'Unexpected reporting currency.');
    check(metadata.timeZone === 'America/New_York', 'Unexpected property time zone.');
    check(!(metadata.samplingMetadatas || []).length, 'Report is sampled.');
    check(!metadata.subjectToThresholding, 'Report is subject to thresholding.');
    check(!metadata.dataLossFromOtherRow, 'Report has data loss from the other row.');
    check(!(metadata.dataTruncationReasons || []).length, 'Report is truncated.');
    check(
      !((metadata.schemaRestrictionResponse || {}).activeMetricRestrictions || []).length,
      'Report has restricted metrics.'
    );
    check(!metadata.emptyReason, 'Report has an empty-result warning.');
    check(
      Number.isSafeInteger(Number(report.rowCount)) &&
        Number(report.rowCount) === rows.length,
      'Not all report rows were returned.'
    );
    check(rows.length > 0, 'No rows returned.');
    check(
      JSON.stringify((report.dimensionHeaders || []).map(header => header.name)) ===
        JSON.stringify(dimensions),
      'Unexpected dimensions.'
    );
    check(
      JSON.stringify((report.metricHeaders || []).map(header => header.name)) ===
        JSON.stringify(metrics),
      'Unexpected metrics.'
    );

    rows.forEach(row => {
      check(
        (row.dimensionValues || []).length === dimensions.length &&
          (row.metricValues || []).length === metrics.length,
        'Invalid row structure.'
      );
      check(row.dimensionValues[0].value === dateValue, 'Unexpected reporting date.');

      row.metricValues.forEach((metric, index) => {
        const name = metrics[index];
        check(
          metric && typeof metric.value === 'string' &&
            metric.value.trim() !== '' && Number.isFinite(Number(metric.value)),
          'Invalid numeric metric: ' + name + '.'
        );

        if (countIndexes.includes(index)) {
          const value = Number(metric.value);
          check(
            Number.isSafeInteger(value) && value >= 0,
            'Invalid count metric: ' + name + '.'
          );
        }
      });
    });

    return {rows: rows, metadata: metadata};
  }

  const source = readReport(
    ['date', campaignDimension],
    {
      fieldName: campaignDimension,
      stringFilter: {matchType: 'CONTAINS', value: 'H_EU', caseSensitive: true}
    },
    [{dimension: {dimensionName: campaignDimension}}]
  );

  const exactNames = new Set();
  const campaignGroups = new Map();

  source.rows.forEach(row => {
    const campaign = row.dimensionValues[1].value;
    check(
      typeof campaign === 'string' && campaign.includes('H_EU') &&
        campaign.length <= 300,
      'Invalid campaign identifier.'
    );
    check(!exactNames.has(campaign), 'Exact duplicate campaign/date key: ' + campaign);
    exactNames.add(campaign);

    const key = campaign.toLowerCase();
    if (!campaignGroups.has(key)) campaignGroups.set(key, []);
    campaignGroups.get(key).push(row);
  });

  const rows = [];
  let combinedCampaigns = 0;

  for (const group of campaignGroups.values()) {
    if (group.length === 1) {
      rows.push(group[0]);
      continue;
    }

    // Use a stable spelling from GA4, independent of API response order.
    const names = group.map(row => row.dimensionValues[1].value).sort();
    const campaign = names[0];

    const combined = readReport(
      ['date'],
      {
        fieldName: campaignDimension,
        inListFilter: {values: names, caseSensitive: true}
      }
    );
    check(
      combined.rows.length === 1,
      'Expected one combined row for campaign: ' + campaign
    );

    rows.push({
      dimensionValues: [{value: dateValue}, {value: campaign}],
      metricValues: combined.rows[0].metricValues
    });
    combinedCampaigns++;

    console.log(JSON.stringify({
      reportDate: date,
      combinedCampaignName: campaign,
      sourceCampaignNames: names
    }));
  }

  const totals = Object.fromEntries(metrics.map(name => [name, 0]));
  rows.forEach(row => {
    row.metricValues.forEach((metric, index) => {
      const name = metrics[index];
      if (name !== 'averagePurchaseRevenue') totals[name] += Number(metric.value);
    });
  });

  delete totals.averagePurchaseRevenue;
  totals.purchaseRevenue = totals.purchaseRevenue.toFixed(2);
  totals.keyEvents = totals.keyEvents.toFixed(6);

  const summary = {
    qualityChecksPassed: true,
    reportDate: date,
    rowsReturned: rows.length,
    sourceRows: source.rows.length,
    combinedCampaigns: combinedCampaigns,
    currency: source.metadata.currencyCode,
    timeZone: source.metadata.timeZone,
    rowSums: totals
  };

  console.log(JSON.stringify(summary, null, 2));
  return {summary: summary, rows: rows};
}
