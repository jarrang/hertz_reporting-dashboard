/** Save and verify one validated GA4 day in the rankings cache. */
function checkGa4RankingsCache() {
  const date = '2026-11-23';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('Another reporting execution is active. Try again shortly.');

  try {
    const cached = ga4RankingsStoreDaily_(date, ga4RankingsReadDaily_(date));
    console.log(JSON.stringify({
      status: 'cache_check_passed',
      reportDate: date,
      cachedCampaigns: cached.length,
      euCampaigns: cached.filter(row => /_EU/i.test(row.name)).length
    }, null, 2));
  } finally {
    lock.releaseLock();
  }
}

/** Read-only check of the reporting date that returned an unnamed campaign. */
function checkGa4RankingsDecember2() {
  const date = '2026-12-02';
  const rows = ga4RankingsReadDaily_(date);
  console.log(JSON.stringify({
    status: 'ga4_day_validated',
    reportDate: date,
    campaignCount: rows.length
  }, null, 2));
}

function ga4RankingsReadDaily_(date) {
  const campaign = 'sessionCampaignName';
  const metrics = ['purchaseRevenue', 'transactions'];
  const report = AnalyticsData.Properties.runReport({
    dateRanges: [{startDate: date, endDate: date}],
    dimensions: [{name: campaign}],
    metrics: metrics.map(name => ({name})),
    dimensionFilter: {andGroup: {expressions: [
      {filter: {
        fieldName: 'sessionDefaultChannelGroup',
        stringFilter: {matchType: 'EXACT', value: 'Email', caseSensitive: true}
      }},
      {notExpression: {filter: {
        fieldName: campaign,
        inListFilter: {values: ['(not set)'], caseSensitive: false}
      }}}
    ]}},
    currencyCode: 'USD',
    limit: 10000
  }, 'properties/269495691');

  const metadata = report.metadata || {};
  const rows = report.rows || [];
  const rowCount = Number(report.rowCount ?? 0);

  if (metadata.currencyCode !== 'USD' ||
      metadata.timeZone !== 'America/New_York' ||
      metadata.subjectToThresholding ||
      metadata.dataLossFromOtherRow ||
      (metadata.samplingMetadatas || []).length ||
      (metadata.dataTruncationReasons || []).length ||
      ((metadata.schemaRestrictionResponse || {}).activeMetricRestrictions || []).length ||
      !Number.isSafeInteger(rowCount) || rowCount !== rows.length ||
      (report.dimensionHeaders || []).map(header => header.name).join(',') !== campaign ||
      (report.metricHeaders || []).map(header => header.name).join(',') !== metrics.join(',')) {
    console.log(JSON.stringify({date, rowCount, rowsReturned: rows.length, metadata}));
    throw new Error('GA4 quality check failed for ' + date + '.');
  }

  const seen = new Map();
  const rankedRows = [];
  let excludedUnnamedRows = 0;

  rows.forEach((row, index) => {
    const dimension = row.dimensionValues?.[0];
    const name = dimension?.value;
    const revenue = row.metricValues?.[0]?.value;
    const transactions = row.metricValues?.[1]?.value;
    const failures = [];

    // An empty string may be omitted from a GA4 dimension value object.
    if (row.dimensionValues?.length !== 1 || !dimension ||
        (name !== undefined && typeof name !== 'string')) {
      failures.push('invalid campaign dimension');
    } else if (seen.has(name)) {
      failures.push('exact duplicate campaign name');
    }

    if (typeof revenue !== 'string' ||
        !/^-?\d+(?:\.\d+)?$/.test(revenue) ||
        !Number.isFinite(Number(revenue))) {
      failures.push('unexpected purchase revenue format');
    }

    if (typeof transactions !== 'string' ||
        !/^\d+$/.test(transactions) ||
        !Number.isSafeInteger(Number(transactions))) {
      failures.push('invalid transactions value');
    }

    if (failures.length) {
      console.log(JSON.stringify({
        reportDate: date,
        rowNumber: index + 1,
        firstMatchingRow: seen.get(name) ?? null,
        failures,
        purchaseRevenue: revenue ?? null,
        transactions: transactions ?? null
      }, null, 2));
      throw new Error('Invalid GA4 row for ' + date + ': ' + failures.join(', ') + '.');
    }

    if (name === undefined || !name.trim() || /^\(not set\)$/i.test(name.trim())) {
      excludedUnnamedRows++;
      return;
    }

    seen.set(name, index + 1);
    rankedRows.push({name, revenue, transactions: Number(transactions)});
  });

  if (excludedUnnamedRows) {
    console.log(JSON.stringify({
      status: 'unnamed_campaign_rows_excluded',
      reportDate: date,
      sourceRows: rows.length,
      excludedRows: excludedUnnamedRows,
      namedRows: rankedRows.length
    }));
  }

  return rankedRows;
}

function ga4RankingsStoreDaily_(date, rows) {
  const id = PropertiesService.getScriptProperties().getProperty('GA4_RANKINGS_CACHE_ID');
  if (!id) throw new Error('Set the GA4_RANKINGS_CACHE_ID script property first.');

  const spreadsheet = SpreadsheetApp.openById(id);
  const tabName = 'Daily GA4';
  let sheet = spreadsheet.getSheetByName(tabName);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(tabName);
    sheet.getRange(1, 1, 1, 3).setValues([
      ['ReportDate', 'CampaignCount', 'Campaign data']
    ]);
    sheet.setFrozenRows(1);
  }

  // Each date has a fixed row, so rerunning a date replaces its previous result.
  const dayOffset = (Date.parse(date + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / 86400000;
  if (!Number.isInteger(dayOffset) || dayOffset < 0) {
    throw new Error('Invalid cache date: ' + date);
  }
  const rowNumber = dayOffset + 2;

  // Keep each JSON cell small without splitting a campaign record between cells.
  const chunks = [];
  let chunk = [];
  let length = 2;

  for (const row of rows) {
    const entry = JSON.stringify(row);
    if (entry.length + 2 > 30000) {
      throw new Error('A campaign record is too large to cache.');
    }
    if (length + entry.length + 1 > 30000) {
      chunks.push('[' + chunk.join(',') + ']');
      chunk = [];
      length = 2;
    }
    length += entry.length + (chunk.length ? 1 : 0);
    chunk.push(entry);
  }
  chunks.push('[' + chunk.join(',') + ']');

  const values = [date, rows.length, ...chunks];
  if (rowNumber > sheet.getMaxRows()) {
    sheet.insertRowsAfter(sheet.getMaxRows(), rowNumber - sheet.getMaxRows());
  }
  if (values.length > sheet.getMaxColumns()) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), values.length - sheet.getMaxColumns());
  }

  const width = Math.max(values.length, sheet.getLastColumn());
  while (values.length < width) values.push('');

  sheet.getRange(rowNumber, 1).setNumberFormat('@');
  sheet.getRange(rowNumber, 1, 1, width).setValues([values]);
  SpreadsheetApp.flush();

  const stored = sheet.getRange(rowNumber, 1, 1, width).getValues()[0];
  const cached = stored.slice(2).filter(Boolean).flatMap(cell => JSON.parse(cell));

  if (stored[0] !== date || stored[1] !== rows.length ||
      JSON.stringify(cached) !== JSON.stringify(rows)) {
    throw new Error('Cache readback did not match GA4 for ' + date + '.');
  }

  return cached;
}
