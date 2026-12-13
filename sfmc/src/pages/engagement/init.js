function init() {
  try {
    report = JSON.parse($('report-data').textContent);
    if (!report.ok) throw new Error(report.error === 'NO_READY_RUN' ? 'No published report is available yet.' : report.error === 'CONFIGURATION_REQUIRED' ? 'Reporting configuration is required.' : 'The engagement report is temporarily unavailable.');
    mask = readMask();
    if (report.mode === 'preview') {
      previewSource = report.previewRows;
      delete report.previewRows;
      applyPreviewSelection();
      $('preview-note').hidden = false;
      document.querySelector('.sidebar-bottom').textContent = 'Local preview · sample records';
    }
    text('last-refreshed', report.mode === 'preview' ? 'Snapshot preview' : 'Last refreshed ' + fmtRun(report.run.CompletedAtISO));
    const refresh = Date.parse(report.run.CompletedAtISO || '');
    $('stale-report').hidden = report.mode === 'preview' || !Number.isFinite(refresh) || Date.now() - refresh <= STALE_AFTER_HOURS * 3600000;
    initFilters();
    render();
    ['period', 'market', 'audience'].forEach(id => $(id).addEventListener('change', e => navigate({
      [id]: e.target.value
    })));
    document.querySelectorAll('[data-bit]').forEach(el => el.addEventListener('change', e => {
      const bit = Number(e.target.dataset.bit);
      setMask(e.target.checked ? mask | bit : mask & ~bit);
    }));
    document.querySelectorAll('[data-mask]').forEach(el => el.addEventListener('click', () => setMask(Number(el.dataset.mask))));
    window.addEventListener('hashchange', () => {
      mask = readMask();
      render();
    });
    $('market-sort').addEventListener('change', renderMarkets);
    $('trend-metric').addEventListener('change', renderTrend);
    $('reset').addEventListener('click', () => {
      setMask(15);
      navigate({
        period: 'MONTH',
        market: 'ALL',
        audience: 'ALL'
      });
    });
    $('definitions').addEventListener('click', () => openReportDialog());
    bindReportDialog();
    $('export').addEventListener('click', exportResults);
    document.querySelector('.skip').addEventListener('click', e => {
      e.preventDefault();
      $('overview').focus();
      $('overview').scrollIntoView();
    });
    $('loading').hidden = true;
    $('report').hidden = false;
    updateMarketScrollHint();
    window.addEventListener('resize', updateMarketScrollHint);
  } catch (error) {
    $('loading').hidden = true;
    $('report').hidden = true;
    text('load-error', 'The engagement report is temporarily unavailable.');
    $('load-error').hidden = false;
  }
}
init();
