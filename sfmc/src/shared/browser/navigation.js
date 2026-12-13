function makeURL(page, updates = {}) {
  const path = report.urls[page];
  if (!path) return null;
  const url = new URL(path, location.href);
  if (!['https:', 'http:', 'file:'].includes(url.protocol)) return null;
  const values = {
    ...report.filters,
    ...updates
  };
  for (const key of ['period', 'market', 'audience', 'stage', 'tier', 'page']) {
    url.searchParams.delete(key);
    if (values[key] !== undefined) url.searchParams.set(key, String(values[key]));
  }
  if (!['overview', 'campaigns'].includes(page)) url.searchParams.delete('stage');
  if (page !== 'database') url.searchParams.delete('tier');
  if (page === 'database' && values.population === 'MARKETABLE') url.hash = 'population=MARKETABLE';
  else url.hash = '';
  return url;
}

function navigate(updates) {
  const url = makeURL(report.page, updates);
  if (url) location.assign(url.href);
}

function options(id, entries, current) {
  if (!$(id)) return;
  $(id).innerHTML = entries.map(([key, label]) => `<option value="${escapeHTML(key)}">${escapeHTML(label)}</option>`).join('');
  $(id).value = current;
}

function refreshPageLinks() {
  document.querySelectorAll('[data-page-link]').forEach(a => {
    const url = makeURL(PAGES[a.dataset.pageLink], {
      page: 1
    });
    if (url) a.href = url.href;
    else {
      a.removeAttribute('href');
      a.setAttribute('aria-disabled', 'true');
    }
  });
}

function initFilters() {
  const periodOrder = ['MONTH', 'QUARTER', 'YTD'];
  const periods = [...report.periods].sort((a, b) => periodOrder.indexOf(a.PeriodType) - periodOrder.indexOf(b.PeriodType));
  options('period', periods.map(p => [p.PeriodType, labelPeriod(p)]), report.filters.period);
  options('market', Object.entries(MARKETS).filter(([key]) => key !== 'UNKNOWN'), report.filters.market);
  options('audience', Object.entries(AUDIENCES).filter(([key]) => key !== 'UNKNOWN'), report.filters.audience);
  options('tier', Object.entries(TIERS), report.filters.tier);
  if ($('tier')) $('tier').disabled = report.filters.audience === 'NON_MEMBER';
  if ($('stage')) $('stage').value = report.filters.stage;
  for (const id of ['period', 'market', 'audience', 'tier', 'stage']) {
    on(id, 'change', event => {
      const next = {
        [id]: event.target.value,
        page: 1
      };
      if (id === 'audience' && next.audience === 'NON_MEMBER') next.tier = 'ALL';
      navigate(next);
    });
  }
  refreshPageLinks();
  on('reset', 'click', () => navigate({
    period: 'MONTH',
    market: 'ALL',
    audience: 'ALL',
    stage: 'ALL',
    tier: 'ALL',
    population: 'STORED',
    page: 1
  }));
}

function showHeader() {
  if (report.page === 'database') {
    text('dates', 'Snapshot ' + fmt(report.audienceTotal.SnapshotDate));
    return;
  }
  text('scope-title', [labelPeriod(report.period), MARKETS[report.filters.market], AUDIENCES[report.filters.audience]].join(' · '));
  text('dates', fmt(report.period.PeriodStart) + ' – ' + fmt(report.period.DataThrough));
}

function readReport() {
  const data = JSON.parse($('report-data').textContent);
  if (!data.ok) {
    const messages = {
      ACCESS_REQUIRED: 'Please sign in to access reporting.',
      NO_READY_RUN: 'No published report is available yet.',
      CONFIGURATION_REQUIRED: 'Reporting is not yet configured.'
    };
    const problem = new Error('REPORT_UNAVAILABLE');
    if (Object.prototype.hasOwnProperty.call(messages, data.error)) problem.reportMessage = messages[data.error];
    throw problem;
  }
  return data;
}

function showRefresh() {
  text('last-refreshed', 'Last refreshed ' + fmtRun(report.run.CompletedAtISO));
  text('stale-report', 'This report has not refreshed in over ' + STALE_AFTER_HOURS + ' hours. The figures below are from the last published report.');
  $('stale-report').hidden = !isReportStale(report.run.CompletedAtISO);
  if (report.mode === 'preview') document.querySelector('.sidebar-bottom').textContent = 'Sample data · UI preview';
}

function bindActions() {
  on('definitions', 'click', definitions);
  bindReportDialog();
  on('export', 'click', exportResults);
}
