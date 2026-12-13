const ga4RankingUsd = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'code'
});

// Each report has one period. Identical EU and All Emails series share this
// page-local cache. Nothing is written to browser storage or requested on click.
const ga4DailyCache = new Map();

function getGa4Days(raw, startTime, periodEnd) {
  if (typeof raw !== 'string' || !raw.length || raw.length > 31200) return null;
  const lastDay = (Date.parse(periodEnd + 'T00:00:00Z') - startTime) / 86400000;
  if (!Number.isInteger(lastDay) || lastDay < 0 || lastDay > 365) return null;
  if (ga4DailyCache.has(raw)) return ga4DailyCache.get(raw);
  let days = null;
  try {
    const parsed = JSON.parse(raw);
    let previous = -1;
    if (Array.isArray(parsed) && parsed.length <= lastDay + 1 && parsed.every(day => {
      if (!Array.isArray(day) || day.length !== 3) return false;
      const [offset, revenue, transactions] = day;
      if (!Number.isInteger(offset) ||
        offset <= previous ||
        offset > lastDay ||
        typeof revenue !== 'string' ||
        !/^-?\d{1,16}\.\d{2}$/.test(revenue) ||
        !Number.isSafeInteger(transactions) ||
        transactions < 0) return false;
      previous = offset;
      return true;
    })) days = parsed;
  } catch (error) {
    // Keep the ranking and period totals available if the daily series is unusable.
  }
  ga4DailyCache.set(raw, days);
  return days;
}

function openGa4RankingDetail(scope, index) {
  const row = report.ga4CampaignRankings?.[scope]?.[index];
  if (!row) return;
  const periodStart = report.period.PeriodStart;
  const periodEnd = report.period.DataThrough;
  const startTime = Date.parse(periodStart + 'T00:00:00Z');
  const days = getGa4Days(row.daysText, startTime, periodEnd);
  let daily = '<p class="ga4-message">Daily GA4 figures are currently unavailable for this campaign.</p>';
  if (Array.isArray(days)) {
    if (!days.length) {
      daily = '<p class="ga4-message">GA4 recorded no purchase revenue or transactions in this period.</p>';
    } else {
      daily = table(['Date', 'Purchase revenue', 'Transactions'], days.map(([offset, revenue, transactions]) => {
        const date = new Date(startTime + offset * 86400000).toISOString().slice(0, 10);
        return `<tr>` +
          `<td>${escapeHTML(fmt(date))}</td>` +
          `<td>${escapeHTML(ga4RankingUsd.format(Number(revenue)))}</td>` +
          `<td>${escapeHTML(num(transactions))}</td></tr>`;
      }), 'Daily GA4 purchase revenue and transactions') + '<p class="small muted">Shows days with purchase revenue or transactions. Daily revenue is rounded for display.</p>';
    }
  }
  text('dialog-title', 'GA4 campaign performance');
  html('dialog-body', `<p class="campaign-detail-name">${escapeHTML(row.name)}</p>` +
    `<p class="insight-note">${escapeHTML(fmt(periodStart))} to ${escapeHTML(fmt(periodEnd))}</p>` +
    `<div class="campaign-detail-kpis">${kpi('Purchase revenue', ga4RankingUsd.format(Number(row.revenue)), 'GA4 period total', '', true)}${kpi('Transactions', num(row.transactions), 'GA4 period total')}</div>` +
    '<section class="campaign-ga4"><h3>Daily breakdown</h3>' +
    daily +
    '</section>');
  openReportDialog();
}

function renderGa4CampaignRankings(scope) {
  const all = scope === 'all';
  $('ga4-ranking-eu').setAttribute('aria-pressed', String(!all));
  $('ga4-ranking-all').setAttribute('aria-pressed', String(all));
  $('ga4-ranking-note').hidden = !all || report.filters.market !== 'ALL';
  const rows = report.ga4CampaignRankings?.[scope];
  if (!Array.isArray(rows) ||
    rows.length > 5 ||
    rows.some(r => !r ||
      typeof r.name !== 'string' ||
      !r.name.trim() ||
      typeof r.revenue !== 'string' ||
      !/^-?\d{1,16}\.\d{2}$/.test(r.revenue) ||
      !Number.isSafeInteger(r.transactions) ||
      r.transactions < 0)) {
    html('ga4-ranking-results', '<p class="empty">GA4 rankings are unavailable for this period.</p>');
    return;
  }
  if (!rows.length) {
    html('ga4-ranking-results', '<p class="empty">No GA4 campaigns match these filters.</p>');
    return;
  }
  html('ga4-ranking-results', table(['Session campaign', 'Purchase revenue', 'Transactions'], rows.map((row, index) => `<tr>` +
    `<td>` +
    `<button type="button" class="campaign-name" data-ga4-scope="${scope}" data-ga4-index="${index}">${escapeHTML(row.name)}</button></td>` +
    `<td>${escapeHTML(ga4RankingUsd.format(Number(row.revenue)))}</td>` +
    `<td>${escapeHTML(num(row.transactions))}</td></tr>`), all ? 'All email campaigns by purchase revenue' : 'EU email campaigns by purchase revenue'));
}

function initGa4CampaignRankings() {
  const storageKey = 'hertz:campaigns:ga4-ranking-scope';
  function selectScope(scope) {
    try {
      sessionStorage.setItem(storageKey, scope);
    } catch (storageError) {}
    try {
      renderGa4CampaignRankings(scope);
    } catch (error) {
      html('ga4-ranking-results', '<p class="empty">GA4 rankings are currently unavailable.</p>');
    }
  }
  on('ga4-ranking-eu', 'click', () => selectScope('eu'));
  on('ga4-ranking-all', 'click', () => selectScope('all'));
  on('ga4-ranking-results', 'click', event => {
    const button = event.target.closest('button[data-ga4-index]');
    if (button) openGa4RankingDetail(button.dataset.ga4Scope, Number(button.dataset.ga4Index));
  });
  let scope = 'eu';
  try {
    if (sessionStorage.getItem(storageKey) === 'all') scope = 'all';
  } catch (storageError) {}
  renderGa4CampaignRankings(scope);
}

function campaigns() {
  html('campaign-table', table(['Campaign / send date', 'Sent', 'Delivered', 'Open rate', 'Click rate', 'Click to open', 'Unsub. rate'], report.campaigns.map((r, i) => {
    const t = rates(r);
    return `<tr>` +
      `<td>` +
      `<button type="button" class="campaign-name" data-detail="${i}">${escapeHTML(r.EmailName)}</button>` +
      `<div class="campaign-meta">${escapeHTML(fmt(r.SendDate))} · ${escapeHTML(MARKETS[r.MarketCode] || r.MarketCode)} · ${escapeHTML(AUDIENCES[r.AudienceType] || 'Unclassified')} · ${escapeHTML(STAGES[r.SendStage] || 'Unclassified')}</div></td>` +
      `<td>${num(t.sent)}</td>` +
      `<td>${num(t.delivered)}</td>` +
      `<td>${pct(t.openRate)}</td>` +
      `<td>${pct(t.ctr)}</td>` +
      `<td>${pct(t.ctor)}</td>` +
      `<td>${pct(t.unsubRate)}</td></tr>`;
  }), 'Campaign performance'));
  pagination('campaign');
  $('export').disabled = !report.campaigns.length;
  on('campaign-table', 'click', e => {
    const b = e.target.closest('[data-detail]');
    if (b) detail(Number(b.dataset.detail));
  });
  try {
    initGa4CampaignRankings();
  } catch (error) {
    html('ga4-ranking-results', '<p class="empty">GA4 rankings are currently unavailable.</p>');
  }
}
