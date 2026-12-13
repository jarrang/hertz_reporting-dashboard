function readEngagement() {
  // Activity 115 publishes 32 disjoint counts per scope. All ten markets and the aggregate
  // must reconcile for ALL, MEMBER and NON_MEMBER before we offer a breakdown.
  function date(value) {
    if (value === null || value === undefined || String(value) === '') {
      fail('INVALID_DATE');
    }
    var d = String(adapter.date(value));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      fail('INVALID_DATE');
    }
    return d;
  }

  function count(value) {
    if (value === null || value === undefined || String(value) === '') {
      fail('INVALID_COUNT');
    }
    var n = Number(value);
    if (!isFinite(n) || n < 0 || n > 9007199254740991 || Math.floor(n) !== n) {
      fail('INVALID_COUNT');
    }
    return n;
  }

  var types = ['MONTH', 'QUARTER', 'YTD'],
    audiences = ['ALL', 'MEMBER', 'NON_MEMBER'];
  var periodType = choice('period', types, 'MONTH'),
    market = choice('market', config.markets, 'ALL'),
    audience = choice('audience', audiences, 'ALL');
  var selected = null,
    options = [],
    seen = {},
    i,
    j;
  for (i = 0; i < periods.length; i++) {
    var p = periods[i],
      type = String(p.PeriodType);
    if (type !== 'MONTH' && type !== 'QUARTER' && type !== 'YTD' || seen[type]) {
      fail('INVALID_PERIODS');
    }
    seen[type] = true;
    var period = {
      PeriodKey: String(p.PeriodKey),
      PeriodType: type,
      PeriodStart: date(p.PeriodStart),
      DataThrough: date(p.DataThrough),
      ClosingSnapshotDate: date(p.ClosingSnapshotDate)
    };
    options.push(period);
    if (type === periodType) {
      if (String(p.CoverageStatus) !== 'COMPLETE') {
        fail('PERIOD_UNAVAILABLE');
      }
      selected = period;
    }
  }
  if (!selected) {
    fail('PERIOD_UNAVAILABLE');
  }

  var payload = {
    ok: true,
    mode: 'live',
    page: page,
    run: {
      RunID: runID,
      CompletedAtISO: adapter.timestamp(run.CompletedAt)
    },
    periods: options,
    period: selected,
    filters: {
      period: periodType,
      market: market,
      audience: audience
    },
    urls: config.urls,
    totals: [],
    trend: [],
    selected: null,
    coverageMarkets: config.engagementMarkets
  };
  var base = [['RunID', runID], ['PeriodKey', selected.PeriodKey]];
  var expected = {},
    scopeCount = config.engagementMarkets.length * audiences.length;
  for (i = 0; i < config.engagementMarkets.length; i++) {
    for (j = 0; j < audiences.length; j++) {
      expected['M=' + config.engagementMarkets[i] + '|A=' + audiences[j]] = true;
    }
  }

  function engagementRow(r, isTotal) {
    var m = String(r.MarketCode),
      a = String(r.AudienceType),
      scope = 'M=' + m + '|A=' + a;
    if (!expected[scope] || String(r.ScopeKey) !== scope || String(r.DefinitionVersion) !== config.engagementDefinition) {
      fail('INVALID_SCOPE');
    }
    var key = String(r.RowKey),
      rowType = String(r.RowType),
      d;
    if (isTotal) {
      if (key !== 'TOTAL' || rowType !== 'TOTAL') {
        fail('INVALID_TOTAL');
      }
      d = date(r.SnapshotDate);
    } else {
      if (rowType !== 'DAY' || !/^DAY:\d{4}-\d{2}-\d{2}$/.test(key)) {
        fail('INVALID_DAY');
      }
      /* Activity 115 makes the date part of RowKey. Avoid an AMPscript date conversion for every day. */
      d = key.substring(4);
    }
    if (d < selected.PeriodStart || d > selected.ClosingSnapshotDate) {
      fail('INVALID_DATE');
    }
    var bins = [],
      s,
      mask,
      field;
    for (s = 0; s < 2; s++) {
      for (mask = 0; mask < 16; mask++) {
        field = 'S' + s + 'M' + (mask < 10 ? '0' : '') + mask;
        bins.push(count(r[field]));
      }
    }
    return {
      scope: scope,
      market: m,
      audience: a,
      date: d,
      bins: bins
    };
  }

  var totals = read(config.de.engagement, scopeCount + 1, 'ScopeKey ASC', base.concat([['RowType', 'TOTAL'], ['RowKey', 'TOTAL']]));
  if (totals.length === 0) {
    payload.emptyReason = 'NO_SNAPSHOT';
    return payload;
  }
  /* A partial publication must not be displayed as a complete EMEA population. */
  if (totals.length !== scopeCount) {
    fail('INCOMPLETE_ENGAGEMENT');
  }

  var byScope = {},
    latestDate = null,
    requestedScope = 'M=' + market + '|A=' + audience;
  for (i = 0; i < totals.length; i++) {
    var total = engagementRow(totals[i], true);
    if (byScope[total.scope] || latestDate !== null && total.date !== latestDate) {
      fail('INVALID_TOTAL');
    }
    byScope[total.scope] = total;
    latestDate = total.date;
    payload.totals.push(total);
  }
  /* Validate the prepared scope rollups, without reading subscriber data. */
  for (i = 0; i < config.engagementMarkets.length; i++) {
    var marketScope = 'M=' + config.engagementMarkets[i] + '|A=';
    for (j = 0; j < 32; j++) {
      if (byScope[marketScope + 'ALL'].bins[j] !== byScope[marketScope + 'MEMBER'].bins[j] + byScope[marketScope + 'NON_MEMBER'].bins[j]) {
        fail('INVALID_ROLLUP');
      }
    }
  }
  for (i = 0; i < audiences.length; i++) {
    for (j = 0; j < 32; j++) {
      var sum = 0;
      for (var m = 1; m < config.engagementMarkets.length; m++) {
        sum += byScope['M=' + config.engagementMarkets[m] + '|A=' + audiences[i]].bins[j];
      }
      if (sum !== byScope['M=ALL|A=' + audiences[i]].bins[j]) {
        fail('INVALID_ROLLUP');
      }
    }
  }
  if (!expected[requestedScope]) {
    payload.emptyReason = 'MARKET_UNAVAILABLE';
    return payload;
  }
  payload.selected = byScope[requestedScope];
  /* Max 366 days, plus one overflow guard. The period cutoff may include 1 Jan of the next year. */
  var days = read(config.de.engagement, 368, 'RowKey ASC', base.concat([['ScopeKey', requestedScope], ['RowType', 'DAY']]));
  if (!days.length || days.length > 367) {
    fail('INCOMPLETE_TREND');
  }

  var previousDate = '';
  for (i = 0; i < days.length; i++) {
    var day = engagementRow(days[i], false);
    if (day.scope !== requestedScope || day.date <= previousDate) {
      fail('INVALID_TREND');
    }
    previousDate = day.date;
    payload.trend.push(day);
  }

  var last = payload.trend[payload.trend.length - 1];
  if (last.date !== payload.selected.date) {
    fail('INCOMPLETE_TREND');
  }
  for (j = 0; j < 32; j++) {
    if (last.bins[j] !== payload.selected.bins[j]) {
      fail('INVALID_TREND');
    }
  }
  return payload;
}

var payload = readEngagement();
