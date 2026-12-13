let chartMetric = 'ctr';

// Each group has its own availability flag. A valid empty group differs from an unavailable one.

// Keep a rendering error local to its panel, including errors in optional metadata.
function renderInsight(id, available, rows, build, message) {
  const target = $(id);
  if (!target) return;
  if (available === true && Array.isArray(rows)) {
    try {
      target.innerHTML = build(rows);
      return;
    } catch (error) {/* Use the panel's unavailable state. */}
  }
  target.innerHTML = '<p class="empty">' + escapeHTML(message) + '</p>';
}

function insightSendCell(r, i, attribute) {
  const market = MARKETS[r.MarketCode] || r.MarketCode;
  const audience = AUDIENCES[r.AudienceType] || 'Unclassified';
  const stage = STAGES[r.SendStage] || 'Unclassified';
  return `<td>` +
    `<button type="button" class="campaign-name" ${attribute}="${i}">${escapeHTML(r.EmailName)}</button>` +
    `<div class="campaign-meta">${escapeHTML(fmt(r.SendDate))} · ${escapeHTML(market)} · ${escapeHTML(audience)} · ${escapeHTML(stage)}</div></td>`;
}

function clickTable(rows) {
  const body = rows.map((r, i) => {
    const t = rates(r);
    return `<tr>${insightSendCell(r, i, 'data-top-detail')}<td>${num(t.clicks)}</td>` +
      `<td>${num(t.delivered)}</td>` +
      `<td>${pct(t.ctr)}</td></tr>`;
  });
  return table(['Campaign / send date', 'Unique clicks', 'Delivered', 'Click through rate'], body, 'Sends with the most unique clicks');
}

function revenueTable(rows) {
  if (!rows.length) return '<p class="empty">No GA4 purchase revenue available for this selection.</p>';
  const body = rows.map((r, i) => {
    const flag = r.GA4MatchStatus === 'PARTIAL' ? '<br><span class="ga4-coverage-label">Partial GA4 coverage</span>' : '';
    return `<tr>${insightSendCell(r, i, 'data-revenue-detail')}<td>${ga4Money(r.GA4PurchaseRevenue)}${flag}</td>` +
      `<td>${num(r.GA4Transactions)}</td>` +
      `<td>${num(r.GA4Sessions)}</td></tr>`;
  });
  const note = rows.some(r => r.GA4MatchStatus === 'PARTIAL') ? '<p class="ga4-coverage-note">For flagged sends, revenue, transactions and sessions cover only the dates available in GA4.</p>' : '';
  return table(['Campaign / send date', 'Purchase revenue (USD)', 'Transactions', 'Sessions'], body, 'Sends with the most GA4 purchase revenue') + note;
}

function stageCards(rows) {
  if (rows.length !== 2 || rows[0].SendStage !== 'PNT' || rows[1].SendStage !== 'RM') throw Error('Invalid stage pair');
  return rows.map(r => {
    const t = rates(r);
    const values = [
      ['Sends', num(t.sent)],
      ['Delivered emails', num(t.delivered)],
      ['Click through rate', pct(t.ctr)],
      ['Unsubscribe rate', pct(t.unsubRate)]
    ];
    const body = values.map(([label, value]) => `<div class="campaign-detail-row"><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
    return `<section class="panel send-stage-card"><h3>${escapeHTML(STAGES[r.SendStage])}</h3><dl>${body}</dl></section>`;
  }).join('');
}

function overviewInsights() {
  renderInsight('top-campaigns', report.topCampaignsAvailable, report.topCampaigns, clickTable, 'Most-clicked sends are currently unavailable.');
  renderInsight('top-revenue', report.topRevenueAvailable, report.topRevenue, revenueTable, 'The GA4 revenue ranking is currently unavailable.');
  renderInsight('stage-comparison', report.stageComparisonAvailable, report.stageTotals, stageCards, 'Send-stage comparison is currently unavailable.');
  on('top-campaigns', 'click', e => {
    const b = e.target.closest('[data-top-detail]');
    if (b) detail(Number(b.dataset.topDetail), 'topCampaigns');
  });
  on('top-revenue', 'click', e => {
    const b = e.target.closest('[data-revenue-detail]');
    if (b) detail(Number(b.dataset.revenueDetail), 'topRevenue');
  });
}

function renderTrend() {
  const daily = report.period.PeriodType === 'MONTH',
    percent = chartMetric !== 'sent';
  const metric = METRICS.find(m => m[1] === chartMetric)[0];
  const points = calendarSeries(report.trend, report.period, daily, false, r => rates(r)[chartMetric]);
  const empty = report.trend.length && percent ? 'No ' + metric.toLowerCase() + ' can be calculated for this selection.' : 'No email trend data for this selection.';
  text('trend-subtitle', (daily ? 'Daily' : 'Monthly') + ' BAU send cohorts');
  drawTrend('email-chart', points, percent, metric + ' by send ' + (daily ? 'date' : 'month'), daily ? 'days' : 'months', empty);
  const rows = (points || []).map(p => {
    let display = percent ? pct(p.value) : num(p.value);
    if (p.value === null) {
      if (!p.row) display = 'N/A · No data';else if (percent && p.row.Sends === 0) display = 'N/A · No sends';else if (chartMetric === 'ctor' && p.row.UniqueOpens === 0) display = 'N/A · No unique opens';
      else if (percent && chartMetric !== 'ctor' && p.row.Delivered === 0) display = 'N/A · No deliveries';
    }
    return `<tr><td>${escapeHTML(p.date)}</td><td>${escapeHTML(display)}</td></tr>`;
  });
  html('email-chart-table', table([daily ? 'Send date' : 'Send month', metric], rows, metric + ' by send ' + (daily ? 'date' : 'month')));
  $('email-chart-table').closest('details').hidden = !points || !report.trend.length;
}

function overview() {
  const t = rates(report.total);
  text('email-scope', 'BAU campaigns · ' + STAGES[report.filters.stage] + ' · performance attributed to sends in the selected period');
  // These card labels are independent of chart options and CSV column names.
  html('kpis', [
    kpi('Send volume', num(t.sent), 'Emails sent', '', true),
    kpi('Delivered emails', num(t.delivered), 'Sent minus bounces'),
    kpi('Click through rate', pct(t.ctr), 'Unique clicks ÷ delivered'),
    kpi('Click to open rate', pct(t.ctor), 'Unique clicks ÷ unique opens')
  ].join(''));
  html('response', [
    ['Delivery rate', 'deliveryRate'],
    ['Open rate', 'openRate'],
    ['Unsubscribe rate', 'unsubRate'],
    ['Bounce rate', 'bounceRate'],
    ['Spam complaint rate', 'complaintRate']
  ].map(([label, key]) => `<div class="health-row"><span>${label}</span><strong>${pct(t[key])}</strong></div>`).join(''));
  html('extra-metrics', [
    ['Unique opens', 'opens'],
    ['Unique clicks', 'clicks'],
    ['Unsubscribes', 'unsubs'],
    ['Bounces', 'bounces'],
    ['Spam complaints', 'complaints'],
    ['Delivered emails', 'delivered']
  ].map(([label, key]) => `<div class="metric-item"><span>${label}</span><strong>${num(t[key])}</strong></div>`).join(''));
  renderTrend();
  on('chart-metric', 'change', e => {
    chartMetric = e.target.value;
    renderTrend();
  });
  $('export').disabled = false;
  overviewInsights();
}
