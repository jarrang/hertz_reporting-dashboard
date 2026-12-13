// Independent Apps Script publication. Rankings use Session campaign and SnapshotKey.
// Send-level matches use Session manual campaign name. The two feeds can refresh separately.
/* Keep the compact daily triples as text inside the escaped report JSON.
   Screen the format here and validate each value when the dialog opens. */

function compactDays(json, lastDay) {
  if (!isFinite(lastDay) || lastDay < 0 || lastDay > 365 || json.length > 31200) return null;
  if (json === '[]') return json;
  if (!/^\[\[(?:0|[1-9]\d{0,2}),"-?\d{1,16}\.\d{2}",(?:0|[1-9]\d{0,15})\](?:,\[(?:0|[1-9]\d{0,2}),"-?\d{1,16}\.\d{2}",(?:0|[1-9]\d{0,15})\]){0,365}\]$/.test(json)) return null;
  return json;
}

function addGa4RankingDetails(rows, period) {
  var loaded = {};
  function utcDate(value) {
    var parts = String(value).split('-');
    if (parts.length !== 3) return NaN;
    return Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }
  var lastDay = (utcDate(period.DataThrough) - utcDate(period.PeriodStart)) / 86400000;
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || typeof row !== 'object') continue;
    // Only the bounded, screened detail string can reach the browser.
    delete row.days;
    delete row.daysText;
    if (Object.prototype.toString.call(row.detailKeys) !== '[object Array]' || !row.detailKeys.length || row.detailKeys.length > 4) {
      delete row.detailKeys;
      continue;
    }
    var cacheKey = row.detailKeys.join(',');
    if (!Object.prototype.hasOwnProperty.call(loaded, cacheKey)) {
      loaded[cacheKey] = null;
      try {
        var json = '';
        for (var j = 0; j < row.detailKeys.length; j++) {
          var key = row.detailKeys[j];
          if (typeof key !== 'string' || !/^D\|[A-Za-z0-9_-]{32}\|[0-3]$/.test(key) || key.slice(-1) !== String(j)) throw new Error('INVALID_DETAIL_KEY');
          var chunk = Platform.Function.LookupOrderedRows(CONFIG.de.rankings, 1, 'SnapshotKey ASC', ['SnapshotKey'], [key]) || [];
          if (chunk.length !== 1) throw new Error('DETAIL_UNAVAILABLE');
          json += String(chunk[0].EUJson || '') + String(chunk[0].AllJson || '').replace(/\s+$/, '');
        }
        loaded[cacheKey] = compactDays(json, lastDay);
      } catch (detailError) {
        /* Keep the rankings available if a stored series is missing. */
      }
    }
    row.daysText = loaded[cacheKey];
    delete row.detailKeys;
  }
}

// The two GA4 session rankings are independent. Neither supplies an SFMC match status.
function readRankingList(value) {
  try {
    var list = Platform.Function.ParseJSON(String(value)),
      clean = [];
    if (Object.prototype.toString.call(list) !== '[object Array]' || list.length > 5) return null;
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      if (!row ||
        typeof row.name !== 'string' ||
        !/\S/.test(row.name) ||
        row.name.length > 300 ||
        /[\x00-\x1f\x7f]/.test(row.name) ||
        typeof row.revenue !== 'string' ||
        !/^-?\d{1,16}\.\d{2}$/.test(row.revenue) ||
        typeof row.transactions !== 'number' ||
        !isFinite(row.transactions) ||
        row.transactions < 0 ||
        row.transactions > 9007199254740991 ||
        Math.floor(row.transactions) !== row.transactions) return null;
      var entry = {
        name: row.name,
        revenue: row.revenue,
        transactions: row.transactions
      };
      var keys = row.detailKeys;
      if (Object.prototype.toString.call(keys) === '[object Array]' && keys.length > 0 && keys.length <= 4) {
        var valid = true;
        for (var j = 0; j < keys.length; j++) {
          if (typeof keys[j] !== 'string' || !/^D\|[A-Za-z0-9_-]{32}\|[0-3]$/.test(keys[j]) || keys[j].slice(-1) !== String(j)) valid = false;
        }
        if (valid) entry.detailKeys = keys;
      }
      clean.push(entry);
    }
    return clean;
  } catch (invalidList) {
    return null;
  }
}
if (payload.ok === true && payload.page === 'campaigns') {
  try {
    var rankingKey = payload.period.PeriodType + '|' + payload.period.PeriodStart + '|' + payload.period.DataThrough;
    var market = payload.filters.market;
    var audience = {
      ALL: 'A',
      MEMBER: 'M',
      NON_MEMBER: 'N'
    }[payload.filters.audience];
    var stage = {
      ALL: 'A',
      PNT: 'P',
      RM: 'R'
    }[payload.filters.stage];
    if (market !== 'ALL' || audience !== 'A' || stage !== 'A') {
      rankingKey += '|' + market + '|' + audience + '|' + stage;
    }
    var rankingRows = Platform.Function.LookupOrderedRows(CONFIG.de.rankings, 1, 'SnapshotKey ASC', ['SnapshotKey'], [rankingKey]) || [];
    if (rankingRows.length === 1) {
      var euRanking = readRankingList(rankingRows[0].EUJson);
      var allRanking = readRankingList(rankingRows[0].AllJson);
      addGa4RankingDetails((euRanking || []).concat(allRanking || []), payload.period);
      payload.ga4CampaignRankings = {
        eu: euRanking,
        all: allRanking
      };
    }
  } catch (rankingError) {
    /* The separate GA4 table must never prevent the BAU report from loading. */
  }
}
