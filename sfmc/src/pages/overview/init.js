let report;

function init() {
  try {
    report = readReport();
    initFilters();
    showHeader();
    showRefresh();
    overview();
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
