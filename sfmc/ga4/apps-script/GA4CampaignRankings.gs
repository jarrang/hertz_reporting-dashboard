/** Publish the current dashboard rankings from the completed daily cache. */
function publishGa4CampaignRankings() {
  ga4RankingsPublish_(false);
}

/** Refresh the latest three reporting dates and publish both rankings. */
function refreshGa4CampaignRankings() {
  ga4RankingsPublish_(true);
}

/** Install after a successful manual publish and dashboard verification. */
function installGa4CampaignRankingsTrigger() {
  const handler = 'refreshGa4CampaignRankings';
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === handler)
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));

  ScriptApp.newTrigger(handler).timeBased().atHour(10).nearMinute(30)
    .everyDays(1).inTimezone('Europe/London').create();
}

function ga4RankingsPublish_(refreshRecentDays) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('Another reporting execution is active. Try again shortly.');

  try {
    const properties = PropertiesService.getScriptProperties();
    const state = JSON.parse(properties.getProperty('GA4_RANKINGS_BACKFILL_STATE') || 'null');
    if (state?.status === 'Running') throw new Error('Wait for the rankings cache backfill to complete.');

    const periods = ga4RankingsPost_({action: 'periods'}).periods;
    if (!Array.isArray(periods) || periods.length !== 3 ||
        ['MONTH', 'QUARTER', 'YTD'].some(type => periods.filter(p => p.type === type).length !== 1)) {
      throw new Error('Expected the three published email reporting periods.');
    }

    const today = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
    const windows = periods.map(period => {
      const first = ga4RanksBackfillDay_(period.start);
      const last = ga4RanksBackfillDay_(period.end);
      if (first > last || last - first >= 366 || period.end >= today) {
        throw new Error('Invalid published period: ' + period.type);
      }
      return {...period, first, last, campaigns: new Map(), detailKeys: new Map()};
    });

    const first = Math.min(...windows.map(window => window.first));
    const last = Math.max(...windows.map(window => window.last));
    if (last - first >= 366) throw new Error('The dashboard periods span more than one cache year.');

    const id = properties.getProperty('GA4_RANKINGS_CACHE_ID');
    const sheet = id && SpreadsheetApp.openById(id).getSheetByName('Daily GA4');
    if (!sheet) throw new Error('The Daily GA4 cache tab is missing.');

    if (refreshRecentDays) {
      const recentStart = Math.max(first, last - 2);
      for (let offset = recentStart; offset <= last; offset++) {
        const date = ga4RanksBackfillDate_(offset);
        ga4RankingsStoreDaily_(date, ga4RankingsReadDaily_(date));
      }
    }

    if (last + 2 > sheet.getLastRow()) {
      throw new Error('The cache is missing reporting dates. Finish the rankings backfill first.');
    }

    const width = Math.max(3, sheet.getLastColumn());
    // A fixed row per day lets us read bounded ranges instead of the entire Sheet at once.
    for (let offset = first; offset <= last; offset += 31) {
      const block = sheet.getRange(offset + 2, 1, Math.min(31, last - offset + 1), width).getValues();
      block.forEach((stored, index) => {
        const day = offset + index;
        const date = ga4RanksBackfillDate_(day);
        if (stored[0] !== date || !Number.isSafeInteger(stored[1]) || stored[1] < 0 || !stored[2]) {
          throw new Error('Missing cache data for ' + date + '.');
        }

        let chunks;
        try {
          chunks = stored.slice(2).filter(cell => cell !== '').map(cell => JSON.parse(cell));
        } catch {
          throw new Error('Invalid cached JSON for ' + date + '.');
        }
        if (!chunks.every(Array.isArray) ||
            chunks.reduce((count, chunk) => count + chunk.length, 0) !== stored[1]) {
          throw new Error('Cached campaign count did not match for ' + date + '.');
        }

        const seen = new Set();
        const applicable = windows.filter(window => day >= window.first && day <= window.last);
        for (const row of chunks.flat()) {
          if (typeof row?.name !== 'string' || !row.name.trim() || seen.has(row.name) ||
              /^\(not set\)$/i.test(row.name) ||
              typeof row.revenue !== 'string' || !/^-?\d{1,16}(?:\.\d{1,40})?$/.test(row.revenue) ||
              !Number.isSafeInteger(row.transactions) || row.transactions < 0) {
            throw new Error('Invalid or duplicate cached campaign for ' + date + '.');
          }
          seen.add(row.name);
          const revenue = ga4RankingsRevenueUnits_(row.revenue);

          for (const window of applicable) {
            const total = window.campaigns.get(row.name) ||
              {name: row.name, revenue: "0", transactions: 0, days: []};
            total.revenue = ga4RankingsAddUnits_(total.revenue, revenue);
            if (revenue !== '0' || row.transactions !== 0) {
              total.days.push([day - window.first, row.revenue, row.transactions]);
            }
            total.transactions += row.transactions;
            if (!Number.isSafeInteger(total.transactions)) {
              throw new Error('Transaction total exceeded the supported range.');
            }
            window.campaigns.set(row.name, total);
          }
        }
      });
    }

    const details = new Map();
    const snapshots = windows.flatMap(window => ga4RankingsScopedSnapshots_(window, details));
    const detailsWritten = ga4RankingsWriteBatches_('saveDetails', 'details', [...details.values()]);
    const written = ga4RankingsWriteBatches_('saveScopes', 'snapshots', snapshots);
    console.log(JSON.stringify({
      status: 'scoped_rankings_published',
      scopesWritten: written,
      detailRecordsWritten: detailsWritten,
      periods: windows.map(({type, start, end}) => ({type, start, end}))
    }, null, 2));
  } finally {
    lock.releaseLock();
  }
}

/** Batch requests below the CloudPage receiver's record and payload limits. */
function ga4RankingsWriteBatches_(action, field, records) {
  let batch = [];
  let written = 0;
  function saveBatch() {
    if (!batch.length) return;
    const result = ga4RankingsPost_({action, [field]: batch});
    if (result.written !== batch.length) throw new Error('Incomplete SFMC write for ' + action + '.');
    written += result.written;
    batch = [];
  }

  for (const record of records) {
    if (batch.length === 16 ||
        JSON.stringify({action, [field]: [...batch, record]}).length > 20000) saveBatch();
    batch.push(record);
  }
  saveBatch();
  return written;
}

function ga4RankingsWithDetail_(row, window, details) {
  const display = ga4RankingsDisplayRow_(row);
  if (!window.detailKeys.has(row.name)) {
    // One series per campaign and period, shared by every ranking scope.
    const days = row.days.map(([offset, revenue, transactions]) =>
      [offset, sfmcDecimal_(revenue, 2), transactions]);
    const series = JSON.stringify(days);
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
      JSON.stringify([window.type, window.start, window.end, row.name, series]),
      Utilities.Charset.UTF_8);
    const id = Utilities.base64EncodeWebSafe(digest).replace(/=+$/, '').slice(0, 32);
    const keys = [];
    for (let offset = 0; offset < series.length; offset += 7800) {
      const key = 'D|' + id + '|' + keys.length;
      details.set(key, {key, type: window.type, start: window.start, end: window.end,
        left: series.slice(offset, offset + 3900),
        right: series.slice(offset + 3900, offset + 7800)});
      keys.push(key);
    }
    window.detailKeys.set(row.name, keys);
  }
  return {...display, detailKeys: window.detailKeys.get(row.name)};
}

// Match the dashboard's 030-stage-hertz-email-jobs naming rules.
function ga4RankingsClassify_(name) {
  const upper = name.toUpperCase();
  const marketAliases = [
    ['GB', ['GB', 'UK']], ['FR', ['FR']], ['DE', ['DE']], ['IT', ['IT']],
    ['ES', ['ES']], ['NL', ['NL']], ['BE', ['BE']], ['LU', ['LU']],
    ['NO', ['NO']], ['SE', ['SE', 'SV']], ['CZ', ['CZ']], ['SK', ['SK']]
  ];
  const match = marketAliases.find(([, aliases]) =>
    aliases.some(code => upper.includes('_EU' + code + '_'))
  );
  return {
    eu: upper.includes('_EU'),
    market: match ? match[0] : null,
    audience: upper.includes('_GPR_') ? 'M' : upper.includes('_NON_') ? 'N' : null,
    stage: upper.includes('_PNT_') ? 'P' : upper.includes('_RM_') ? 'R' : null
  };
}

function ga4RankingsScopedSnapshots_(window, details) {
  const {type, start, end, campaigns} = window;
  const sorted = [...campaigns.values()].sort(ga4RankingsCompare_).map(row =>
    ({row, tags: ga4RankingsClassify_(row.name)})
  );
  const snapshots = [];
  for (const market of ['ALL','BE','CZ','DE','ES','FR','GB','IT','LU','NL','NO','SE','SK']) {
    for (const audience of ['A', 'M', 'N']) {
      for (const stage of ['A', 'P', 'R']) {
        const matched = sorted.filter(({tags}) =>
          (market === 'ALL' || market === tags.market) &&
          (audience === 'A' || audience === tags.audience) &&
          (stage === 'A' || stage === tags.stage)
        );
        snapshots.push({type, start, end, market, audience, stage,
          eu: matched.filter(({tags}) => tags.eu).slice(0, 5).map(({row}) => ga4RankingsWithDetail_(row, window, details)),
          all: matched.slice(0, 5).map(({row}) => ga4RankingsWithDetail_(row, window, details))
        });
      }
    }
  }
  return snapshots;
}

// Fixed-scale integer strings keep all GA4 decimal digits until display rounding.
function ga4RankingsRevenueUnits_(text) {
  const negative = text.charAt(0) === '-';
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const units = (whole + fraction.padEnd(40, '0')).replace(/^0+(?=\d)/, '');
  return negative && units !== '0' ? '-' + units : units;
}

function ga4RankingsMagnitudeOrder_(a, b) {
  if (a.length !== b.length) return a.length < b.length ? -1 : 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

function ga4RankingsAddUnits_(a, b) {
  if (a === '0') return b;
  if (b === '0') return a;

  let negativeA = a.charAt(0) === '-';
  let negativeB = b.charAt(0) === '-';
  a = negativeA ? a.slice(1) : a;
  b = negativeB ? b.slice(1) : b;

  const subtract = negativeA !== negativeB;
  const order = ga4RankingsMagnitudeOrder_(a, b);
  if (subtract && order === 0) return '0';
  if (order < 0) {
    [a, b] = [b, a];
    negativeA = negativeB;
  }

  const digits = [];
  let carry = 0;
  for (let i = a.length - 1, j = b.length - 1; i >= 0; i--, j--) {
    const left = Number(a.charAt(i));
    const right = j >= 0 ? Number(b.charAt(j)) : 0;
    const value = subtract ? left - right - carry : left + right + carry;
    carry = subtract ? (value < 0 ? 1 : 0) : Math.floor(value / 10);
    digits.push(String((value + 10) % 10));
  }
  if (!subtract && carry) digits.push(String(carry));
  return (negativeA ? '-' : '') + digits.reverse().join('').replace(/^0+(?=\d)/, '');
}

function ga4RankingsCompare_(a, b) {
  if (a.revenue !== b.revenue) {
    const negativeA = a.revenue.charAt(0) === '-';
    const negativeB = b.revenue.charAt(0) === '-';
    if (negativeA !== negativeB) return negativeA ? 1 : -1;
    if (negativeA) return ga4RankingsMagnitudeOrder_(a.revenue.slice(1), b.revenue.slice(1));
    return ga4RankingsMagnitudeOrder_(b.revenue, a.revenue);
  }
  if (a.transactions !== b.transactions) return b.transactions - a.transactions;
  return a.name === b.name ? 0 : a.name < b.name ? -1 : 1;
}

function ga4RankingsDisplayRow_(row) {
  if (row.name.length > 300 || /[\x00-\x1f\x7f]/.test(row.name)) {
    throw new Error('A ranked campaign exceeds the receiver name constraints.');
  }

  const negative = row.revenue.charAt(0) === '-';
  const digits = (negative ? row.revenue.slice(1) : row.revenue).padStart(41, '0');
  const revenue = (negative ? '-' : '') + digits.slice(0, -40) + '.' + digits.slice(-40);

  return {name: row.name, revenue: sfmcDecimal_(revenue, 2), transactions: row.transactions};
}

function ga4RankingsPost_(payload) {
  const properties = PropertiesService.getScriptProperties();
  const token = properties.getProperty('SFMC_INGEST_TOKEN');
  const endpoint = properties.getProperty('GA4_RANKINGS_ENDPOINT');

  if (!/^[A-Za-z0-9]{64}$/.test(token || '') ||
      endpoint !== 'https://pub.emails.hertz.com/ga4-campaign-rankings') {
    throw new Error('Check GA4_RANKINGS_ENDPOINT and SFMC_INGEST_TOKEN in Script properties.');
  }

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json; charset=utf-8',
    headers: {'X-GA4-Token': token},
    payload: JSON.stringify(payload),
    followRedirects: false,
    validateHttpsCertificates: true,
    muteHttpExceptions: true
  });

  let result;
  try {
    result = JSON.parse(response.getContentText().replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The rankings Code Resource returned a non-JSON response.');
  }

  if (response.getResponseCode() !== 200 || result?.ok !== true) {
    const known = ['access_denied', 'receiver_not_configured', 'invalid_payload',
      'periods_unavailable', 'periods_changed', 'write_not_confirmed', 'receiver_error'];
    const reason = known.includes(result?.error) ? result.error : 'unexpected_response';
    throw new Error('Rankings Code Resource error: ' + reason);
  }

  return result;
}
