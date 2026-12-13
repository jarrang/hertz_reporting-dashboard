// Display name, property and rate flag. Display names also form part of the CSV contract.
const METRICS = [
  ['Send volume', 'sent', false],
  ['Delivered emails', 'delivered', false],
  ['Delivery rate', 'deliveryRate', true],
  ['Unique opens', 'opens', false],
  ['Open rate', 'openRate', true],
  ['Unique clicks', 'clicks', false],
  ['Click through rate', 'ctr', true],
  ['Click to open rate', 'ctor', true],
  ['Unsubscribes', 'unsubs', false],
  ['Unsubscribe rate', 'unsubRate', true],
  ['Bounces', 'bounces', false],
  ['Bounce rate', 'bounceRate', true],
  ['Spam complaints', 'complaints', false],
  ['Spam complaint rate', 'complaintRate', true]
];
// Ratios use the aggregated counts for the selection. Never average job-level rates.
// Zero clicks is a measured zero. Missing counts or a zero denominator give N/A.
const rates = r => {
  const t = {
    sent: r.Sends,
    delivered: r.Delivered,
    opens: r.UniqueOpens,
    clicks: r.UniqueClicks,
    unsubs: r.Unsubscribes,
    bounces: r.Bounces,
    complaints: r.Complaints
  };
  return {
    ...t,
    deliveryRate: ratio(t.delivered, t.sent),
    openRate: ratio(t.opens, t.delivered),
    ctr: ratio(t.clicks, t.delivered),
    ctor: ratio(t.clicks, t.opens),
    unsubRate: ratio(t.unsubs, t.delivered),
    bounceRate: ratio(t.bounces, t.sent),
    complaintRate: ratio(t.complaints, t.delivered)
  };
};

function selectionDifference(value, reference) {
  if (value === null || reference === null || !Number.isFinite(value) || !Number.isFinite(reference)) return '';
  const points = (value - reference) * 100;
  return Math.abs(points) < .005 ? 'In line with this selection' : (points > 0 ? '+' : '-') + pf.format(Math.abs(points)) + ' percentage points versus this selection';
}

function campaignMetricGroup(title, keys, values) {
  const rows = METRICS.filter(([, key]) => keys.includes(key)).map(([label, key, isRate]) => `<div class="campaign-detail-row">` +
    `<dt>${escapeHTML(label)}</dt>` +
    `<dd>${escapeHTML(isRate ? pct(values[key]) : num(values[key]))}</dd></div>`).join('');
  return `<section class="campaign-detail-group"><h3>${escapeHTML(title)}</h3><dl>${rows}</dl></section>`;
}

/* GA4 is campaign-identifier based. A reused identifier cannot support a unique JobID match. */
const ga4Money = n => n === null || n === undefined ? 'N/A' : '$' + new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
}).format(n);
const ga4Decimal = n => n === null || n === undefined ? 'N/A' : new Intl.NumberFormat('en-GB', {
  maximumFractionDigits: 2
}).format(n);

// Use the same campaign figures for both CSV downloads and the detail dialogue.
// The EU and global GA4 rankings are separate aggregates, never per-job values.
const ga4CampaignColumns = [
  ['Sessions', r => r.GA4Sessions, num],
  ['Engaged sessions', r => r.GA4EngagedSessions, num],
  ['Views (pages / screens)', r => r.GA4Views, num],
  ['Transactions', r => r.GA4Transactions, num],
  ['Purchase revenue', r => r.GA4PurchaseRevenue, ga4Money],
  ['Average transaction value', r => ratio(r.GA4PurchaseRevenue, r.GA4Transactions), ga4Money],
  ['Purchase events', r => r.GA4EcommercePurchases, num],
  ['All key events (attributed)', r => r.GA4KeyEvents, ga4Decimal]
];

function ga4Performance(row) {
  const status = ['MATCHED', 'PARTIAL', 'NO_DATA', 'MULTI_JOB'].includes(row.GA4MatchStatus) ? row.GA4MatchStatus : 'UNAVAILABLE';
  const eligible = status === 'MATCHED' || status === 'PARTIAL';
  const values = ga4CampaignColumns.map(([, get]) => {
    const value = eligible ? get(row) : null;
    return Number.isFinite(value) ? value : null;
  });
  return {
    status,
    values
  };
}

function ga4Tile(label, value) {
  return `<div class="ga4-tile"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`;
}

function ga4CampaignDetail(row) {
  const title = '<h3>Website performance (GA4)</h3>';
  const message = copy => `<section class="campaign-ga4">${title}<p class="ga4-message">${copy}</p></section>`;
  try {
    const {
      status,
      values
    } = ga4Performance(row);
    if (status === 'NO_DATA') return message('No GA4 data matched this email for the selected period.');
    if (status === 'MULTI_JOB') return message('This GA4 identifier is shared by multiple sending jobs. Metrics are withheld to avoid double-counting.');
    if (status !== 'PARTIAL' && status !== 'MATCHED') return message('GA4 figures are currently unavailable for this email.');
    const coverage = status === 'PARTIAL' ? '<p class="ga4-message ga4-coverage"><strong>Partial GA4 coverage.</strong> The campaign matched, but GA4 data is missing for some dates in the selected period. These figures cover the available dates only.</p>' : '';
    const issue = row.GA4InvalidMetric ? '<p class="ga4-message">Some GA4 figures could not be verified and are shown as N/A.</p>' : '';
    const tiles = ga4CampaignColumns.map(([label,, format], i) => ga4Tile(label, format(values[i]))).join('');
    return `<section class="campaign-ga4">${title}${coverage}${issue}<div class="ga4-grid">${tiles}</div></section>`;
  } catch (error) {
    return message('GA4 figures are currently unavailable for this email.');
  }
}

function campaignDetail(row) {
  const t = rates(row),
    baseline = report.total ? rates(report.total) : null;
  const badges = [
    MARKETS[row.MarketCode] || row.MarketCode || 'Unclassified',
    AUDIENCES[row.AudienceType] || 'Unclassified',
    STAGES[row.SendStage] || 'Unclassified'
  ];
  return `<div class="campaign-detail-intro">` +
    `<p class="campaign-detail-name">${escapeHTML(row.EmailName)}</p>` +
    `<div class="campaign-detail-meta">` +
    `<span class="campaign-detail-date">Sent ${escapeHTML(fmt(row.SendDate))}</span>${badges.map(label => `<span class="campaign-detail-badge">${escapeHTML(label)}</span>`).join('')}</div></div>` +
    `<div class="campaign-detail-kpis">${kpi('Sends', num(t.sent), 'Emails sent', '', true)}` +
      `${kpi('Open rate', pct(t.openRate), 'Unique opens ÷ delivered', baseline ? selectionDifference(t.openRate, baseline.openRate) : '')}` +
      `${kpi('Click through rate', pct(t.ctr), 'Unique clicks ÷ delivered', baseline ? selectionDifference(t.ctr, baseline.ctr) : '')}</div>` + (
    baseline ? '<p class="insight-note">Compared with all sends in this selection, including this send.</p>' : '') +
    `<div class="campaign-detail-groups">${campaignMetricGroup('Delivery', ['sent', 'delivered', 'deliveryRate', 'bounces', 'bounceRate'], t)}` +
      `${campaignMetricGroup('Engagement', ['opens', 'openRate', 'clicks', 'ctr', 'ctor'], t)}` +
      `${campaignMetricGroup('Unsubscribes & complaints', ['unsubs', 'unsubRate', 'complaints', 'complaintRate'], t)}</div>` +
    ga4CampaignDetail(row);
}

function detail(index, source = 'campaigns') {
  const row = report[source]?.[index];
  if (!row) return;
  text('dialog-title', 'Campaign performance');
  html('dialog-body', campaignDetail(row));
  openReportDialog();
}

// Export unrounded counts and percentages in the declared column order.
function emailValues(row) {
  const totals = rates(row);
  return METRICS.map(([, key, isRate]) => isRate ? percentage(totals[key]) : totals[key]);
}
