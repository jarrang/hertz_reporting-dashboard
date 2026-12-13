function pagination(prefix) {
  const p = report.pagination,
    start = (p.page - 1) * 25;
  text(prefix === 'source' ? 'source-count' : 'table-count', p.total ? `${num(start + 1)}–${num(Math.min(start + 25, p.total))} of ${num(p.total)}` : 'No matching results');
  text(prefix === 'source' ? 'source-page' : 'page', `${p.page} / ${p.pages}`);
  const prev = prefix === 'source' ? 'source-prev' : 'prev',
    next = prefix === 'source' ? 'source-next' : 'next';
  $(prev).disabled = p.page <= 1;
  $(next).disabled = p.page >= p.pages;
  on(prev, 'click', () => navigate({
    page: p.page - 1
  }));
  on(next, 'click', () => navigate({
    page: p.page + 1
  }));
}

// Export uses the same protected route and scope as ordinary pagination.
// Read the JSON data block only. Never insert fetched markup into this page.
let exportJob = null,
  readyUrl = null;
const detailList = data => data.page === 'campaigns' ? data.campaigns : data.sources;

function exportCheck(valid, message = 'The results did not reconcile. Refresh the report and try again.') {
  if (!valid) throw new Error(message);
}

function checkExportPage(data, page) {
  const p = report.pagination,
    got = data?.pagination;
  exportCheck(data?.ok === true && data.page === report.page && data.mode === report.mode, 'This page is unavailable. Refresh the report and check your access.');
  exportCheck(report.run?.RunID && data.run?.RunID === report.run.RunID, 'A new report was published. Refresh the page and export again.');
  exportCheck(['PeriodKey', 'PeriodType', 'PeriodStart', 'DataThrough', 'ClosingSnapshotDate'].every(k => data.period?.[k] === report.period[k]) &&
    ['period', 'market', 'audience', 'stage', 'tier'].every(k => data.filters?.[k] === report.filters[k]), 'The reporting period or filters changed. Refresh the page and export again.');
  exportCheck(data.pageSize === 25 &&
    Number.isSafeInteger(p.total) &&
    p.total >= 0 &&
    p.pages === Math.max(1, Math.ceil(p.total / 25)) &&
    Number.isInteger(page) &&
    page >= 1 &&
    page <= p.pages &&
    got?.page === page &&
    got.pages === p.pages &&
    got.total === p.total);
  if (report.page === 'campaigns') {
    exportCheck(data.total?.CampaignCount === p.total);
  } else {
    exportCheck(data.acquisitionTotal?.SourceCount === p.total &&
      data.acquisitionTotal.SubscriberCount === report.acquisitionTotal.SubscriberCount &&
      ['SnapshotDate', 'StoredCount', 'MarketableCount'].every(k => data.audienceTotal?.[k] === report.audienceTotal[k]));
  }
  const rows = detailList(data);
  exportCheck(Array.isArray(rows) && rows.length === Math.min(25, p.total - (page - 1) * 25));
  return rows;
}

function exportPageURL(page) {
  const url = new URL(location.href);
  url.hash = '';
  url.search = '';
  for (const key of ['period', 'market', 'audience']) url.searchParams.set(key, report.filters[key]);
  if (report.page === 'campaigns') url.searchParams.set('stage', report.filters.stage);
  url.searchParams.set('page', String(page));
  return url.href;
}
async function readExportPage(page, job) {
  const controller = new AbortController();
  job.controller = controller;
  const timer = setTimeout(() => controller.abort(), 45000);
  let source;
  try {
    const response = await fetch(exportPageURL(page), {
      method: 'GET',
      mode: 'same-origin',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal
    });
    if (!response.ok || response.redirected) throw new Error();
    source = await response.text();
  } catch (error) {
    throw new Error(controller.signal.aborted ? 'The request timed out. Please try again.' : 'Could not load the next page. Check your connection or refresh to sign in again.');
  } finally {
    clearTimeout(timer);
    job.controller = null;
  }
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const block = doc.querySelector('script#report-data[type="application/json"]');
  exportCheck(block, 'The report is unavailable. Refresh the page to check your access.');
  try {
    return JSON.parse(block.textContent);
  } catch (error) {
    throw new Error('The report returned incomplete data. Please try again.');
  }
}

function clearReadyExport() {
  if (readyUrl) URL.revokeObjectURL(readyUrl);
  readyUrl = null;
  $('export-download').hidden = true;
  $('export-download').removeAttribute('href');
}

function exportNotice(message, error = false) {
  $('export-feedback').hidden = false;
  $('export-feedback').classList.toggle('export-failed', error);
  text('export-status', message);
}

function cancelFullExport() {
  if (!exportJob) return;
  exportJob.cancelled = true;
  exportJob.controller?.abort();
}

function setExportBusy(busy) {
  $('export-all').disabled = busy;
  $('export').disabled = busy || report.page === 'campaigns' && report.pagination.total === 0;
  $('export-cancel').hidden = !busy;
  $('export-progress').hidden = !busy;
}
async function exportAllResults() {
  if (exportJob) return;
  const p = report.pagination,
    health = report.page === 'audience-health';
  const job = {
    controller: null,
    cancelled: false
  };
  exportJob = job;
  const progress = $('export-progress'),
    seen = new Set(),
    parts = [];
  let count = 0,
    sourceTotal = 0,
    page = 1;
  clearReadyExport();
  progress.max = p.pages;
  progress.value = 0;
  setExportBusy(true);
  exportNotice('Preparing CSV…');
  $('export-cancel').focus({
    preventScroll: true
  });
  try {
    checkExportPage(report, p.page);
    for (page = 1; page <= p.pages; page++) {
      exportNotice('Preparing page ' + num(page) + ' of ' + num(p.pages) + '…');
      const data = page === p.page ? report : await readExportPage(page, job);
      if (job.cancelled) return;
      const rows = checkExportPage(data, page);
      for (const row of rows) {
        let key;
        if (health) {
          exportCheck(typeof row.SourceSystem === 'string' &&
            typeof row.SourceCode === 'string' &&
            Number.isSafeInteger(row.SubscriberCount) &&
            row.SubscriberCount >= 0);
          key = JSON.stringify([row.SourceSystem, row.SourceCode]);
          sourceTotal += row.SubscriberCount;
        } else {
          exportCheck(Number.isSafeInteger(row.JobID));
          key = row.JobID;
        }
        exportCheck(!seen.has(key), 'Duplicate records were found. Refresh the report and try again.');
        seen.add(key);
      }
      const csv = exportRows(data);
      const prefix = health ? 2 : 1;
      exportCheck(csv.length === prefix + rows.length);
      if (page === 1) {
        // The single TOTAL row describes the whole selection, not an individual page.
        if (health) csv[1][csv[1].length - 2] = '';
        parts.push(csvText(csv));
      } else {
        // Only the first part includes the UTF-8 signature, column names and optional total.
        parts.push('\r\n', csvText(csv.slice(prefix)).slice(1));
      }
      count += rows.length;
      progress.value = page;
    }
    exportCheck(count === p.total && seen.size === p.total);
    if (health) exportCheck(sourceTotal === report.acquisitionTotal.SubscriberCount, 'The source counts do not add up to the published acquisition total. Refresh the report and try again.');
    if (job.cancelled) return;
    const link = $('export-download');
    readyUrl = URL.createObjectURL(new Blob(parts, {
      type: 'text/csv;charset=utf-8'
    }));
    link.href = readyUrl;
    link.download = exportFilename(true);
    link.hidden = false;
    exportNotice('CSV ready with ' + num(count) + (health ? ' acquisition sources and one summary row.' : ' campaign sends.'));
    link.click();
  } catch (error) {
    if (!job.cancelled) {
      clearReadyExport();
      exportNotice('Export stopped' + (page <= p.pages ? ' on page ' + num(page) : '') + '. No CSV was created. ' + error.message, true);
    }
  } finally {
    const restore = document.activeElement === $('export-cancel');
    if (job.cancelled) exportNotice('Export cancelled. No CSV was created.');
    exportJob = null;
    setExportBusy(false);
    if (restore) $('export-all').focus({
      preventScroll: true
    });
  }
}

function initFullExport() {
  const p = report.pagination;
  // Where all results fit on one page, the existing download is already complete.
  if (p.pages <= 1) {
    text('export', 'Export CSV');
    return;
  }
  if (report.mode !== 'live') return;
  $('export').classList.remove('primary');
  $('export-all').hidden = false;
  text('export-all', 'Export all (' + num(p.total) + ')');
  $('export-all').setAttribute('aria-label', 'Export all ' + num(p.total) + ' filtered ' + (report.page === 'campaigns' ? 'campaign sends' : 'acquisition sources') + ' as CSV');
  on('export-all', 'click', exportAllResults);
  on('export-cancel', 'click', cancelFullExport);
  window.addEventListener('pagehide', () => {
    cancelFullExport();
    clearReadyExport();
    $('export-feedback').hidden = true;
  });
}
