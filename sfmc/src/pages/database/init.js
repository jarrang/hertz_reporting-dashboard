let report;

function init() {
  try {
    report = readReport();
    report.filters.population = readPopulation();
    initFilters();
    initPopulation();
    renderScope();
    showHeader();
    showRefresh();
    database();
    bindActions();
    $('loading').hidden = true;
    $('report').hidden = false;
  } catch (error) {
    $('loading').hidden = true;
    $('report').hidden = true;
    text('load-error', error.reportMessage || 'This report is currently unavailable. Please try again later.');
    $('load-error').hidden = false;
  }
}
init();
