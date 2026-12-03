/** Start or resume the initial rankings cache backfill. Writes to Sheets only. */
function startGa4RankingsBackfill() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('Another reporting execution is active. Try again shortly.');

  try {
    const properties = PropertiesService.getScriptProperties();
    const id = properties.getProperty('GA4_RANKINGS_CACHE_ID');
    if (!id) throw new Error('Set GA4_RANKINGS_CACHE_ID first.');
    const sheet = SpreadsheetApp.openById(id).getSheetByName('Daily GA4');
    if (!sheet) throw new Error('Run checkGa4RankingsCache first.');

    const result = ga4RankingsPost_({action: 'periods'});
    const periods = result.periods;
    if (!Array.isArray(periods) || periods.length !== 3 ||
        ['MONTH', 'QUARTER', 'YTD'].some(type => periods.filter(p => p.type === type).length !== 1)) {
      throw new Error('Expected the three published dashboard reporting periods.');
    }

    const ytd = periods.find(p => p.type === 'YTD');
    const start = ga4RanksBackfillDay_(ytd.start);
    const end = ga4RanksBackfillDay_(ytd.end);
    const today = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
    if (start > end || end - start >= 366 || ytd.end >= today ||
        periods.some(p => ga4RanksBackfillDay_(p.start) < start ||
                         ga4RanksBackfillDay_(p.end) > end ||
                         p.start > p.end)) {
      throw new Error('The published report dates are outside the supported backfill window.');
    }

    ga4RanksBackfillRemoveTrigger_();
    properties.setProperty('GA4_RANKINGS_BACKFILL_STATE', JSON.stringify({
      start, end, cursor: start, errors: 0, status: 'Running'
    }));
    ScriptApp.newTrigger('runGa4RankingsBackfillWorker').timeBased().everyMinutes(5).create();
    console.log(JSON.stringify({status: 'backfill_started', start: ytd.start, end: ytd.end}));
  } finally {
    lock.releaseLock();
  }

  runGa4RankingsBackfillWorker();
}

/** Runs a bounded batch and saves a checkpoint after each date. */
function runGa4RankingsBackfillWorker() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;

  const key = 'GA4_RANKINGS_BACKFILL_STATE';
  const properties = PropertiesService.getScriptProperties();
  let state;

  try {
    state = JSON.parse(properties.getProperty(key) || 'null');
    if (!state || state.status !== 'Running') {
      ga4RanksBackfillRemoveTrigger_();
      return;
    }

    const id = properties.getProperty('GA4_RANKINGS_CACHE_ID');
    const sheet = SpreadsheetApp.openById(id).getSheetByName('Daily GA4');
    if (!sheet) throw new Error('Daily GA4 cache tab is missing.');
    const started = Date.now();
    let imported = 0;
    let reused = 0;

    while (state.cursor <= state.end && imported < 16 && Date.now() - started < 110000) {
      const date = ga4RanksBackfillDate_(state.cursor);
      if (ga4RanksBackfillHasDay_(sheet, state.cursor, date)) {
        reused++;
      } else {
        const rows = ga4RankingsReadDaily_(date);
        ga4RankingsStoreDaily_(date, rows);
        imported++;
      }
      state.cursor++;
      state.errors = 0;
      properties.setProperty(key, JSON.stringify(state));
    }

    const complete = state.cursor > state.end;
    if (complete) {
      state.status = 'Complete';
      properties.setProperty(key, JSON.stringify(state));
      ga4RanksBackfillRemoveTrigger_();
    }
    console.log(JSON.stringify({
      status: complete ? 'cache_backfill_complete' : 'cache_backfill_progress',
      start: ga4RanksBackfillDate_(state.start),
      end: ga4RanksBackfillDate_(state.end),
      daysCovered: state.cursor - state.start,
      expectedDays: state.end - state.start + 1,
      daysImportedThisRun: imported,
      cachedDaysReusedThisRun: reused,
      nextDate: complete ? null : ga4RanksBackfillDate_(state.cursor)
    }, null, 2));
  } catch (error) {
    if (state && state.status === 'Running') {
      state.errors++;
      if (state.errors >= 3) {
        state.status = 'Paused';
        ga4RanksBackfillRemoveTrigger_();
      }
      properties.setProperty(key, JSON.stringify(state));
      console.log(JSON.stringify({
        status: state.status,
        nextDate: ga4RanksBackfillDate_(state.cursor),
        consecutiveErrors: state.errors
      }));
    }
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function ga4RanksBackfillDay_(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Invalid reporting date.');
  }
  const offset = (Date.parse(date + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / 86400000;
  if (!Number.isInteger(offset) || offset < 0 || ga4RanksBackfillDate_(offset) !== date) {
    throw new Error('Invalid reporting date: ' + date);
  }
  return offset;
}

function ga4RanksBackfillDate_(offset) {
  return new Date(Date.UTC(2026, 0, 1) + offset * 86400000).toISOString().slice(0, 10);
}

/** Check the fixed date row and its stored campaign count before reusing it. */
function ga4RanksBackfillHasDay_(sheet, offset, date) {
  const rowNumber = offset + 2;
  if (rowNumber > sheet.getLastRow()) return false;
  const row = sheet.getRange(rowNumber, 1, 1, Math.max(3, sheet.getLastColumn())).getValues()[0];
  if (row[0] !== date || !Number.isSafeInteger(row[1]) || row[1] < 0 || !row[2]) return false;

  try {
    const chunks = row.slice(2).filter(value => value !== '').map(value => JSON.parse(value));
    return chunks.every(Array.isArray) &&
      chunks.reduce((count, chunk) => count + chunk.length, 0) === row[1];
  } catch (error) {
    return false;
  }
}

function ga4RanksBackfillRemoveTrigger_() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === 'runGa4RankingsBackfillWorker')
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
}
