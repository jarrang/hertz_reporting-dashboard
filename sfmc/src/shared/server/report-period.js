// Read the requested window. Scope every prepared read by this run, period and filter key.
function one(de, order, filters) {
  var rows = read(de, 2, order, filters);
  if (rows.length !== 1) {
    fail('DATA_UNAVAILABLE');
  }
  return rows[0];
}

function count(value) {
  if (value === null || value === undefined || String(value) === '') {
    return null;
  }
  var n = Number(value);
  if (!isFinite(n) || n < 0 || n > 9007199254740991 || Math.floor(n) !== n) {
    fail('INVALID_COUNT');
  }
  return n;
}

function requiredCount(value) {
  var n = count(value);
  if (n === null) {
    fail('DATA_UNAVAILABLE');
  }
  return n;
}

function date(value) {
  return value === null || value === undefined || String(value) === '' ? null : adapter.date(value);
}

function transform(rows, fn) {
  var result = [],
    i;
  for (i = 0; i < rows.length; i++) {
    result.push(fn(rows[i]));
  }
  return result;
}

var selectedType = choice('period', ['MONTH', 'QUARTER', 'YTD'], 'MONTH'),
  selected = null,
  seen = {},
  periodOptions = [],
  i;
for (i = 0; i < periods.length; i++) {
  var row = periods[i],
    type = String(row.PeriodType);
  if (type !== 'MONTH' && type !== 'QUARTER' && type !== 'YTD' || seen[type]) {
    fail('INVALID_PERIODS');
  }
  seen[type] = true;
  periodOptions.push({
    PeriodKey: String(row.PeriodKey),
    PeriodType: type,
    PeriodStart: date(row.PeriodStart),
    DataThrough: date(row.DataThrough)
  });
  if (type === selectedType) {
    selected = row;
  }
}
if (!selected || String(selected.CoverageStatus) !== 'COMPLETE') {
  fail('PERIOD_UNAVAILABLE');
}

function periodRow(row) {
  return {
    PeriodKey: String(row.PeriodKey),
    PeriodType: String(row.PeriodType),
    PeriodStart: date(row.PeriodStart),
    PeriodEndExclusive: date(row.PeriodEndExclusive),
    DataThrough: date(row.DataThrough),
    ClosingSnapshotDate: date(row.ClosingSnapshotDate)
  };
}

var market = choice('market', config.markets, 'ALL'),
  audience = choice('audience', ['ALL', 'MEMBER', 'NON_MEMBER'], 'ALL');
var stage = area === 'EMAIL_BAU' ? choice('stage', ['ALL', 'PNT', 'RM'], 'ALL') : 'ALL';
var tier = page === 'database' && audience !== 'NON_MEMBER' ? choice('tier', config.tiers, 'ALL') : 'ALL';
var payload = {
  ok: true,
  mode: 'live',
  page: page,
  run: {
    RunID: runID,
    CompletedAtISO: adapter.timestamp(run.CompletedAt)
  },
  periods: periodOptions,
  period: periodRow(selected),
  filters: {
    period: selectedType,
    market: market,
    audience: audience,
    stage: stage,
    tier: tier
  },
  urls: config.urls,
  pageSize: 25
};
var periodKey = String(selected.PeriodKey);

function scoped(scope, extra) {
  return [['RunID', runID], ['PeriodKey', periodKey], ['ScopeKey', scope]].concat(extra || []);
}
