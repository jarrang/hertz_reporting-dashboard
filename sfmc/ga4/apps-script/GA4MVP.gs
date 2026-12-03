/* Add as a NEW Apps Script file named GA4MVP.
 * Keep Code.gs and the file containing sfmcDecimal_().
 * This file creates fresh production run IDs and owns only its own triggers.
 */
const GA4_MVP = Object.freeze({
  endpoint: 'https://pub.emails.hertz.com/ga4-ingest',
  stateKey: 'SFMC_GA4_MVP_STATE',
  timerKey: 'SFMC_GA4_MVP_TIMER',
  enabledKey: 'SFMC_GA4_MVP_ENABLED',
  propertyTimeZone: 'America/New_York',
  scheduleTimeZone: 'Europe/London',
  startHour: 7,
  days: 14
});

/* Run ONCE after creating the two production staging DEs and republishing
 * the supplied receiver. Installs the daily schedule and starts today's run.
 */
function installGa4DailyRefresh() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) throw new Error('A GA4 controller is running; try again shortly.');
  try {
    const properties = PropertiesService.getScriptProperties();
    const token = properties.getProperty('SFMC_INGEST_TOKEN');
    if (!token || !/^[A-Za-z0-9]{64}$/.test(token)) throw new Error('Invalid SFMC_INGEST_TOKEN.');
    if (typeof testGa4ReadOnly !== 'function' || typeof sfmcDecimal_ !== 'function') {
      throw new Error('Keep the existing GA4 reader and decimal helper in this project.');
    }
    ga4MvpRemoveTriggers_('startGa4DailyRefresh');
    try {
      ScriptApp.newTrigger('startGa4DailyRefresh').timeBased()
        .atHour(GA4_MVP.startHour).nearMinute(0).everyDays(1)
        .inTimezone(GA4_MVP.scheduleTimeZone).create();
      properties.setProperty(GA4_MVP.enabledKey, 'true');
    } catch (ignored) {
      properties.setProperty(GA4_MVP.enabledKey, 'false');
      ga4MvpRemoveTriggers_('startGa4DailyRefresh');
      throw new Error('Could not install the daily GA4 trigger.');
    }
    console.log('Daily GA4 refresh installed for approximately 07:00 UK time.');
  } finally {
    lock.releaseLock();
  }
  return startGa4DailyRefresh();
}

/* Scheduled daily; run manually to resume today's interrupted run. */
function startGa4DailyRefresh() {
  const userLock = LockService.getUserLock();
  if (!userLock.tryLock(1000)) {
    console.log('A GA4 controller is already running; start skipped.');
    return {skipped: true};
  }
  try {
    const scriptLock = LockService.getScriptLock();
    if (!scriptLock.tryLock(1000)) throw new Error('Another GA4 worker is running; try again shortly.');
    try {
      const properties = PropertiesService.getScriptProperties();
      if (properties.getProperty(GA4_MVP.enabledKey) !== 'true') {
        throw new Error('GA4 daily refresh is disabled. Run installGa4DailyRefresh to enable it.');
      }
      const today = Utilities.formatDate(new Date(), GA4_MVP.propertyTimeZone, 'yyyy-MM-dd');
      const end = ga4MvpShiftDate_(today, -1);
      const start = ga4MvpShiftDate_(end, -(GA4_MVP.days - 1));
      let state = JSON.parse(properties.getProperty(GA4_MVP.stateKey) || 'null');
      if (!state || state.windowStart !== start || state.windowEnd !== end) {
        // A partial previous window remains unpromoted; today's window gets its own ID.
        state = {version: 2, batchId: Utilities.getUuid(), windowStart: start,
          windowEnd: end, expectedDays: GA4_MVP.days, nextDay: 0,
          dailyCounts: {}, expectedRows: 0, status: 'Running'};
        properties.setProperty(GA4_MVP.stateKey, JSON.stringify(state));
      }
      if (state.status === 'Complete') {
        ga4MvpStopMinute_('complete');
        console.log("Today's GA4 reporting window is already complete.");
        return {status: 'Complete', batchId: state.batchId};
      }
      if (state.status !== 'Running') throw new Error('Unexpected saved GA4 run status.');
      const old = JSON.parse(properties.getProperty(GA4_MVP.timerKey) || 'null');
      const triggers = ScriptApp.getProjectTriggers().filter(t =>
        t.getHandlerFunction() === 'runGa4DailyRefreshWorker');
      if (!(old && old.active && old.batchId === state.batchId &&
          Number.isFinite(old.deadlineMs) && Date.now() < old.deadlineMs && triggers.length === 1)) {
        ga4MvpRemoveTriggers_('runGa4DailyRefreshWorker');
        const timer = {batchId: state.batchId, active: true,
          deadlineMs: Date.now() + 45 * 60 * 1000, consecutiveErrors: 0};
        properties.setProperty(GA4_MVP.timerKey, JSON.stringify(timer));
        try {
          ScriptApp.newTrigger('runGa4DailyRefreshWorker').timeBased().everyMinutes(1).create();
        } catch (ignored) {
          ga4MvpStopMinute_('timer_creation_failed');
          throw new Error('Could not start the GA4 day worker.');
        }
      }
      console.log(JSON.stringify({batchId: state.batchId, windowStart: start,
        windowEnd: end, expectedDays: GA4_MVP.days, daysUploaded: state.nextDay}, null, 2));
    } finally {
      scriptLock.releaseLock();
    }
  } finally {
    userLock.releaseLock();
  }
  // Process the first pending day immediately, then one day per timer execution.
  return runGa4DailyRefreshWorker();
}

function runGa4DailyRefreshWorker() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return {skipped: true};
  try {
    const properties = PropertiesService.getScriptProperties();
    const timer = JSON.parse(properties.getProperty(GA4_MVP.timerKey) || 'null');
    const state = JSON.parse(properties.getProperty(GA4_MVP.stateKey) || 'null');
    if (properties.getProperty(GA4_MVP.enabledKey) !== 'true' || !timer || !timer.active) {
      ga4MvpStopMinute_('inactive');
      return;
    }
    if (!state || state.batchId !== timer.batchId) {
      ga4MvpStopMinute_('state_changed');
      throw new Error('GA4 worker state changed; the previous timer was stopped.');
    }
    if (state.status === 'Complete') {
      ga4MvpStopMinute_('complete');
      return {status: 'Complete', batchId: state.batchId};
    }
    if (!Number.isFinite(timer.deadlineMs) || Date.now() >= timer.deadlineMs) {
      ga4MvpStopMinute_('time_limit');
      throw new Error('GA4 refresh time limit reached. Run startGa4DailyRefresh to resume.');
    }
    try {
      const result = ga4MvpProcessNextDay_();
      if (result && result.skipped) return result;
      if (!result || result.batchId !== timer.batchId) throw new Error('Unexpected GA4 worker result.');
      if (result.status === 'Complete') {
        ga4MvpStopMinute_('complete');
      } else {
        timer.consecutiveErrors = 0;
        properties.setProperty(GA4_MVP.timerKey, JSON.stringify(timer));
      }
      return result;
    } catch (error) {
      timer.consecutiveErrors = (timer.consecutiveErrors || 0) + 1;
      let message = String(error && error.message ? error.message : 'GA4 worker failed.');
      const token = properties.getProperty('SFMC_INGEST_TOKEN');
      if (token) message = message.split(token).join('[redacted]');
      timer.lastError = message.slice(0, 400);
      properties.setProperty(GA4_MVP.timerKey, JSON.stringify(timer));
      if (timer.consecutiveErrors >= 3) ga4MvpStopMinute_('repeated_errors');
      throw new Error('GA4 day worker: ' + timer.lastError);
    }
  } finally {
    lock.releaseLock();
  }
}

/* Stops future MVP uploads; preserves saved progress and SFMC data. */
function stopGa4DailyRefresh() {
  PropertiesService.getScriptProperties().setProperty(GA4_MVP.enabledKey, 'false');
  ga4MvpRemoveTriggers_('startGa4DailyRefresh');
  ga4MvpStopMinute_('stopped_manually');
  console.log('GA4 daily and minute triggers stopped.');
}

function ga4MvpRemoveTriggers_(handler) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === handler)
    .forEach(t => ScriptApp.deleteTrigger(t));
}

function ga4MvpStopMinute_(reason) {
  const properties = PropertiesService.getScriptProperties();
  const timer = JSON.parse(properties.getProperty(GA4_MVP.timerKey) || '{}');
  timer.active = false;
  timer.stopReason = reason;
  properties.setProperty(GA4_MVP.timerKey, JSON.stringify(timer));
  ga4MvpRemoveTriggers_('runGa4DailyRefreshWorker');
  console.log('GA4 day timer stopped: ' + reason + '.');
}

function ga4MvpShiftDate_(value, days) {
  const date = new Date(value + 'T00:00:00Z');
  return new Date(date.getTime() + days * 86400000).toISOString().slice(0, 10);
}

function ga4MvpProcessNextDay_() {
  const properties = PropertiesService.getScriptProperties();
  const stateKey = GA4_MVP.stateKey;
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(1000)) {
    console.log('Another GA4 execution is running; this execution skipped.');
    return {skipped: true};
  }

  const started = Date.now();

  try {
    const state = JSON.parse(properties.getProperty(stateKey) || 'null');
    const dates = ga4MvpWindowDates_(state);

    if (
      !state || state.version !== 2 ||
      !Number.isInteger(state.nextDay) ||
      state.nextDay < 0 || state.nextDay > dates.length ||
      !state.dailyCounts || typeof state.dailyCounts !== 'object' ||
      Array.isArray(state.dailyCounts) ||
      typeof state.batchId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
        .test(state.batchId) ||
      !['Running', 'Complete'].includes(state.status)
    ) {
      throw new Error('Invalid saved GA4 run state.');
    }

    if (Object.keys(state.dailyCounts).length !== state.nextDay) {
      throw new Error('Saved completed-day counts do not match progress.');
    }

    let savedTotal = 0;
    for (let day = 0; day < state.nextDay; day++) {
      const count = state.dailyCounts[dates[day]];
      if (!Number.isInteger(count) || count < 1 || count >= 2000) {
        throw new Error('Invalid saved daily row count.');
      }
      savedTotal += count;
    }

    if (savedTotal !== state.expectedRows) {
      throw new Error('Invalid saved total row count.');
    }

    if (state.status === 'Complete' && state.nextDay !== dates.length) {
      throw new Error('Invalid completed-run state.');
    }

    const run = ga4MvpPost_({
      Action: 'BeginRun',
      BatchId: state.batchId,
      WindowStart: state.windowStart,
      WindowEnd: state.windowEnd,
      ExpectedDays: String(dates.length)
    });

    if (run.expectedDays !== dates.length) {
      throw new Error('SFMC reporting-day count does not match the saved window.');
    }

    if (run.status === 'Complete') {
      if (state.nextDay !== dates.length || run.expectedRows !== state.expectedRows) {
        throw new Error('SFMC completed state does not match saved progress.');
      }
      state.status = 'Complete';
      properties.setProperty(stateKey, JSON.stringify(state));
      const summary = {
        batchId: state.batchId,
        status: 'Complete',
        daysUploaded: state.nextDay,
        rowsUploadedSoFar: state.expectedRows
      };
      console.log(JSON.stringify(summary, null, 2));
      return summary;
    }

    if (run.status !== 'Running' || state.status !== 'Running') {
      throw new Error('The saved and SFMC runs are not both Running.');
    }

    let processedDate = null;
    let rowsThisDay = 0;

    if (state.nextDay < dates.length) {
      processedDate = dates[state.nextDay];
      const report = testGa4ReadOnly(processedDate);

      if (
        !report || !report.summary ||
        report.summary.qualityChecksPassed !== true ||
        report.summary.reportDate !== processedDate ||
        !Array.isArray(report.rows) ||
        report.rows.length !== report.summary.rowsReturned ||
        report.rows.length < 1 || report.rows.length >= 2000
      ) {
        throw new Error('The daily report did not pass the configurable-window checks.');
      }

      const names = [
        'Sessions', 'EngagedSessions', 'Views', 'Transactions',
        'PurchaseRevenue', 'AveragePurchaseRevenue',
        'EcommercePurchases', 'KeyEvents'
      ];
      const campaigns = new Set();

      // Prepare and validate every row before resetting this batch/date.
      const rows = report.rows.map(source => {
        if (
          !source || !Array.isArray(source.dimensionValues) ||
          !source.dimensionValues[1] ||
          typeof source.dimensionValues[1].value !== 'string' ||
          !Array.isArray(source.metricValues) || source.metricValues.length !== 8
        ) {
          throw new Error('Unexpected GA4 row structure.');
        }

        const row = {
          BatchId: state.batchId,
          ReportDate: processedDate,
          CampaignName: source.dimensionValues[1].value
        };

        if (
          row.CampaignName.length > 300 ||
          !row.CampaignName.includes('H_EU') ||
          /[\x00-\x1f\x7f]/.test(row.CampaignName) ||
          /^\s|\s$/.test(row.CampaignName)
        ) {
          throw new Error('Invalid campaign name in the daily report.');
        }

        const campaignKey = row.CampaignName.toLowerCase();
        if (campaigns.has(campaignKey)) {
          throw new Error('Duplicate campaign/date after case normalisation.');
        }
        campaigns.add(campaignKey);

        names.forEach((name, index) => {
          const metric = source.metricValues[index];
          if (!metric || typeof metric.value !== 'string' || !metric.value.trim()) {
            throw new Error('Missing GA4 metric value.');
          }
          const value = metric.value;
          if (index === 4 || index === 5 || index === 7) {
            const scale = index === 7 ? 6 : 2;
            row[name] = sfmcDecimal_(value, scale);
            const pattern = index === 7
              ? /^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/
              : /^-?(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$/;
            if (typeof row[name] !== 'string' || !pattern.test(row[name])) {
              throw new Error('Decimal exceeds the SFMC field format.');
            }
          } else {
            if (!/^[0-9]+$/.test(value)) {
              throw new Error('Invalid GA4 count value.');
            }
            const count = Number(value);
            if (!Number.isSafeInteger(count) || count < 0 || count > 2147483647) {
              throw new Error('Count exceeds the SFMC Number field.');
            }
            row[name] = String(count);
          }
        });
        return row;
      });

      if (Date.now() - started > 210000) {
        throw new Error('Daily time budget reached before staging was reset.');
      }

      const reset = ga4MvpPost_({
        Action: 'ResetDay',
        BatchId: state.batchId,
        ReportDate: processedDate
      });
      if (!Number.isInteger(reset.rowsDeleted) || reset.rowsDeleted < 0) {
        throw new Error('The staging-day reset was not confirmed.');
      }

      for (const row of rows) {
        if (Date.now() - started > 210000) {
          throw new Error('Daily time budget reached. Rerun to restart this unfinished day.');
        }
        const reply = ga4MvpPost_(row);
        if (reply.rowsWritten !== 1) {
          throw new Error('A staging-row write was not confirmed.');
        }
      }

      rowsThisDay = rows.length;
      state.dailyCounts[processedDate] = rowsThisDay;
      state.nextDay++;
      state.expectedRows += rowsThisDay;
      properties.setProperty(stateKey, JSON.stringify(state));
    }

    if (state.nextDay === dates.length) {
      const completed = ga4MvpPost_({
        Action: 'CompleteRun',
        BatchId: state.batchId,
        DailyCounts: state.dailyCounts
      });
      if (completed.status !== 'Complete' || completed.expectedRows !== state.expectedRows) {
        throw new Error('The completed-window counts were not confirmed by SFMC.');
      }
      state.status = 'Complete';
      properties.setProperty(stateKey, JSON.stringify(state));
    }

    const summary = {
      batchId: state.batchId,
      status: state.status,
      processedDate: processedDate,
      rowsThisDay: rowsThisDay,
      daysUploaded: state.nextDay,
      expectedDays: dates.length,
      rowsUploadedSoFar: state.expectedRows,
      elapsedSeconds: Math.round((Date.now() - started) / 1000)
    };
    console.log(JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    lock.releaseLock();
  }
}

function ga4MvpWindowDates_(state) {
  if (
    !state || !Number.isInteger(state.expectedDays) ||
    state.expectedDays < 1 || state.expectedDays > 14
  ) {
    throw new Error('Invalid configurable reporting window.');
  }
  const pattern = /^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/;
  const parse = value => {
    if (typeof value !== 'string' || !pattern.test(value)) return null;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
      ? date : null;
  };
  const start = parse(state.windowStart);
  const end = parse(state.windowEnd);
  if (!start || !end || start.getTime() > end.getTime()) {
    throw new Error('Invalid configurable reporting dates.');
  }
  const days = (end.getTime() - start.getTime()) / 86400000 + 1;
  if (days !== state.expectedDays) {
    throw new Error('Reporting dates do not match ExpectedDays.');
  }
  return Array.from({length: days}, (_, index) =>
    new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10)
  );
}

function ga4MvpPost_(payload) {
  const token = PropertiesService.getScriptProperties().getProperty('SFMC_INGEST_TOKEN');
  if (!token || !/^[A-Za-z0-9]{64}$/.test(token)) {
    throw new Error('Invalid SFMC_INGEST_TOKEN.');
  }

  let response;
  try {
    response = UrlFetchApp.fetch(GA4_MVP.endpoint, {
      method: 'post',
      contentType: 'application/json; charset=utf-8',
      headers: {'X-GA4-Token': token},
      payload: JSON.stringify(payload),
      followRedirects: false,
      validateHttpsCertificates: true,
      muteHttpExceptions: true
    });
  } catch (ignored) {
    throw new Error('SFMC HTTPS request failed. Rerun to resume the saved window.');
  }

  const status = response.getResponseCode();
  let body;
  try {
    body = JSON.parse(response.getContentText('UTF-8').replace(/^\uFEFF/, ''));
  } catch (ignored) {
    throw new Error('SFMC returned a non-JSON response (HTTP ' + status + ').');
  }

  if (!(
    status >= 200 && status < 300 && body && body.ok === true &&
    body.batchId === payload.BatchId
  )) {
    const known = [
      'access_denied', 'receiver_not_configured', 'receiver_error',
      'invalid_payload', 'invalid_json', 'unexpected_field',
      'missing_or_invalid_field', 'invalid_batch_id', 'invalid_window',
      'run_mismatch', 'run_not_found', 'run_not_running',
      'invalid_report_date', 'invalid_daily_counts', 'validation_limit_reached',
      'row_count_mismatch', 'invalid_campaign', 'invalid_count',
      'invalid_decimal', 'write_not_confirmed'
    ];
    const reason = body && known.includes(body.error) ? body.error : 'unexpected_response';
    throw new Error('SFMC: ' + reason + ' (HTTP ' + status + ').');
  }
  return body;
}
