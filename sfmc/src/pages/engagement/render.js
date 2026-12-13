const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC'
});
let report,
  mask = 15,
  previewSource = null;

function text(id, value) {
  $(id).textContent = value;
}

function html(id, value) {
  $(id).innerHTML = value;
}

function readMask() {
  const raw = new URLSearchParams(location.hash.slice(1)).get('signals');
  return /^(?:[1-9]|1[0-5])$/.test(raw || '') ? Number(raw) : 15;
}

function labelPeriod(p) {
  const year = p.PeriodStart.slice(0, 4);
  return p.PeriodType === 'YTD' ? 'YTD ' + year : p.PeriodType === 'QUARTER' ? 'Q' + (Math.floor((Number(p.PeriodStart.slice(5, 7)) - 1) / 3) + 1) + ' ' + year : new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(p.PeriodStart + 'T00:00:00Z'));
}

function selectionLabel() {
  return SIGNALS.filter(s => mask & s.bit).map(s => s.label).join(' or ');
}

// The bit values are fixed by the 16 signal combinations in activity 115.
const OPEN = 1,
  CLICK = 2,
  RENTAL = 4,
  RESERVATION = 8;
const SIGNALS = [{
  bit: OPEN,
  label: 'Email opens'
}, {
  bit: CLICK,
  label: 'Email clicks'
}, {
  bit: RENTAL,
  label: 'Recent rentals'
}, {
  bit: RESERVATION,
  label: 'Upcoming reservations'
}];

function summarise(row, selectedMask) {
  // Activity 115 supplies two sets of 16 signal combinations.
  // S0 is no send and S1 is sent. Each address appears in one bin.
  const combinations = 16;
  const signalCounts = SIGNALS.map(() => 0);
  let total = 0,
    sent = 0,
    matching = 0,
    other = 0,
    commercialOnly = 0;
  row.bins.forEach((count, index) => {
    const signals = index % combinations;
    total += count;
    if (index >= combinations) sent += count;

    // A click and an open can both appear in the breakdown.
    // In the headline the same address counts only once.
    if (signals & selectedMask) matching += count;
    else if (signals !== 0) other += count;
    SIGNALS.forEach(({
      bit
    }, position) => {
      if (signals & bit) signalCounts[position] += count;
    });
    const hasRentalActivity = signals & (RENTAL | RESERVATION);
    const hasEmailActivity = signals & (OPEN | CLICK);
    if (hasRentalActivity && !hasEmailActivity) commercialOnly += count;
  });
  return {
    total,
    matching,
    other,
    sent,
    unengaged: row.bins[combinations],
    // S1M00, sent with no signal
    insufficient: row.bins[0],
    // S0M00, no send and no signal
    noMatch: total - matching,
    rate: ratio(matching, total),
    signalCounts,
    commercialOnly
  };
}

function getTotal(m, a) {
  return report.totals.find(r => r.market === m && r.audience === a);
}

function makeURL(page, updates = {}) {
  const path = report.urls[page];
  if (!path) return null;
  const url = new URL(path, location.href);
  if (url.protocol !== 'https:') return null;
  const values = {
    ...report.filters,
    ...updates
  };
  ['period', 'market', 'audience', 'stage', 'tier', 'page'].forEach(k => url.searchParams.delete(k));
  ['period', 'market', 'audience'].forEach(k => url.searchParams.set(k, values[k]));
  if (page === 'engagement') url.hash = 'signals=' + mask;
  else url.hash = '';
  return url;
}

function refreshLinks() {
  document.querySelectorAll('[data-page-link]').forEach(a => {
    if (previewSource) {
      a.removeAttribute('href');
      a.setAttribute('aria-disabled', 'true');
      return;
    }
    const url = makeURL(PAGES[a.dataset.pageLink]);
    if (url) a.href = url.href;
  });
}

function navigate(updates) {
  if (previewSource) {
    report.filters = {
      ...report.filters,
      ...updates
    };
    applyPreviewSelection();
    initFilters();
    render();
    return;
  }
  const url = makeURL('engagement', updates);
  if (url) location.assign(url.href);
}

function options(id, entries, current) {
  html(id, entries.map(([key, label]) => `<option value="${escapeHTML(key)}">${escapeHTML(label)}</option>`).join(''));
  $(id).value = current;
}

function initFilters() {
  options('period', [...report.periods].sort((a, b) => ['MONTH', 'QUARTER', 'YTD'].indexOf(a.PeriodType) - ['MONTH', 'QUARTER', 'YTD'].indexOf(b.PeriodType)).map(p => [p.PeriodType, labelPeriod(p)]), report.filters.period);
  options('market', Object.entries(MARKETS).map(([k, v]) => [k, report.coverageMarkets.includes(k) ? v : v + ' (not covered)']), report.filters.market);
  options('audience', Object.entries(AUDIENCES), report.filters.audience);
  refreshLinks();
}

function setMask(next) {
  if (next < 1 || next > 15) {
    updateSignals();
    $('signal-status').classList.remove('sr-only');
    text('signal-status', 'Keep at least one signal selected.');
    return;
  }
  mask = next;
  /* Fragments are browser-only: no new gateway query parameter. */
  try {
    history.replaceState(null, '', '#signals=' + mask);
  } catch (e) {/* Filters still work if history is unavailable. */}
  render();
}

function updateSignals() {
  document.querySelectorAll('[data-bit]').forEach(el => {
    el.checked = Boolean(mask & Number(el.dataset.bit));
  });
  document.querySelectorAll('[data-mask]').forEach(el => el.setAttribute('aria-pressed', String(Number(el.dataset.mask) === mask)));
  $('signal-status').classList.add('sr-only');
  text('signal-status', 'Matching any: ' + selectionLabel() + '.');
}

function kpi(label, value, detail, featured = false) {
  return `<article class="kpi ${featured ? 'featured' : ''}">` +
    `<div class="kpi-title">${escapeHTML(label)}</div>` +
    `<div class="kpi-value">${escapeHTML(value)}</div>` +
    `<p class="kpi-detail">${escapeHTML(detail)}</p></article>`;
}

function bar(v, total) {
  return `<div class="eng-bar" aria-hidden="true"><span style="width:${total ? v / total * 100 : 0}%"></span></div>`;
}

function table(head, body, label) {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${escapeHTML(label)}">` +
    `<table>` +
    `<thead>` +
    `<tr>${head.map(h => `<th scope="col">${escapeHTML(h)}</th>`).join('')}</tr></thead>` +
    `<tbody>${body.join('')}</tbody></table></div>`;
}

function renderDistribution(s) {
  const groups = [{
    label: 'Matching selected signals',
    n: s.matching,
    c: '#ffcc00'
  }, {
    label: 'Other engagement signals only',
    n: s.other,
    c: '#0a7986'
  }, {
    label: 'Sent, no recorded engagement',
    n: s.unengaged,
    c: '#a5a59e'
  }, {
    label: 'Insufficient history',
    n: s.insufficient,
    c: '#52524e'
  }];
  html('distribution', `<div class="engagement-stack" aria-hidden="true">${groups.map(g => `<span style="width:${s.total ? 100 * g.n / s.total : 0}%;background:${g.c}"></span>`).join('')}</div>` +
    groups.map(g => `<div class="distribution-row">` +
      `<span class="swatch" style="background:${g.c}" aria-hidden="true"></span>` +
      `<span>${escapeHTML(g.label)}</span>` +
      `<strong>${num(g.n)}<small>${pct(ratio(g.n, s.total))}</small></strong></div>`).join(''));
}

function renderSignals(s) {
  html('signal-metrics', SIGNALS.map((signal, i) => `<div class="signal-metric ${mask & signal.bit ? 'included' : ''}">` +
    `<div class="metric-label">` +
    `<span>${escapeHTML(signal.label)}${mask & signal.bit ? '' : ' <small>· not selected</small>'}</span>` +
    `<span class="signal-values">` +
    `<strong>${num(s.signalCounts[i])}</strong>` +
    `<small>${pct(ratio(s.signalCounts[i], s.total))}</small></span></div>${bar(s.signalCounts[i], s.total)}</div>`).join('') +
    `<p class="engagement-legend">` +
      `<strong>${num(s.commercialOnly)}</strong> email addresses have rental or reservation activity but no recorded open or click.</p>`);
}

function renderTrend() {
  const points = report.trend.map(r => ({
      date: r.date,
      ...summarise(r, mask)
    })),
    measure = $('trend-metric').value,
    isRate = measure === 'rate';
  text('trend-note', points.length ? `${points.length} recorded snapshot${points.length === 1 ? '' : 's'} · ${fmt(points[0].date)}${points.length === 1 ? '' : ' to ' + fmt(points[points.length - 1].date)}` : 'No historical snapshots available.');
  $('trend-panel').classList.toggle('single-snapshot', points.length < 2);
  if (points.length < 2) {
    const p = points[0];
    html('trend-chart', `<div class="trend-empty">${p ? `<strong>${isRate ? pct(p.rate) : num(p.matching)}</strong>` : ''}<div>` +
      `<span>${p ? 'First recorded snapshot · ' + fmt(p.date) : 'No recorded snapshots'}</span>` +
      `<span>Trend will appear as more daily snapshots are collected.</span></div></div>`);
  } else {
    const W = 760,
      H = 235,
      left = 60,
      right = 32,
      top = 24,
      bottom = 42,
      ts = s => Date.parse(s + 'T00:00:00Z'),
      min = ts(points[0].date),
      max = ts(points[points.length - 1].date),
      limit = isRate ? 1 : Math.max(1, ...points.map(p => p.matching)) * 1.12;
    const x = d => left + (ts(d) - min) / (max - min) * (W - left - right),
      y = v => H - bottom - v / limit * (H - top - bottom),
      axisValue = v => isRate ? Math.round(v * 100) + '%' : new Intl.NumberFormat('en-GB', {
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(v);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${isRate ? 'Engagement rate' : 'Matching audience'} over time">` +
      `<title>${isRate ? 'Engagement rate' : 'Matching audience'} over time</title>`;
    for (let i = 0; i <= 4; i++) {
      const v = limit * i / 4;
      svg += `<line x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e5de"/>` +
        `<text x="${left - 10}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#63635e">${axisValue(v)}</text>`;
    }
    let path = '',
      previous = null;
    points.forEach(p => {
      const v = p[measure];
      if (v === null) {
        previous = null;
        return;
      }
      const contiguous = previous && ts(p.date) - ts(previous.date) === 86400000;
      path += (contiguous ? 'L' : 'M') + x(p.date) + ',' + y(v) + ' ';
      previous = p;
    });
    svg += `<path d="${path}" fill="none" stroke="#0a7986" stroke-width="2.5" stroke-linejoin="round"/>`;
    points.forEach(p => {
      if (p[measure] !== null) svg += `<circle cx="${x(p.date)}" cy="${y(p[measure])}" r="${points.length > 90 ? 1.5 : 3}" fill="#0a7986">` +
        `<title>${fmt(p.date)}: ${isRate ? pct(p.rate) : num(p.matching)}</title></circle>`;
    });
    const ticks = Math.min(5, Math.max(1, Math.round((max - min) / 86400000)));
    for (let i = 0; i <= ticks; i++) {
      const t = min + (max - min) * i / ticks;
      svg += `<text x="${left + (W - left - right) * i / ticks}" y="${H - 15}" text-anchor="middle" font-size="11" fill="#63635e">${shortDate.format(new Date(t))}</text>`;
    }
    svg += '</svg>';
    html('trend-chart', svg);
  }
  html('trend-table', table(['Snapshot', 'Marketable', 'Matching', 'Engagement %', 'No matching signal'], points.map(p => `<tr>` +
    `<td>${fmt(p.date)}</td>` +
    `<td>${num(p.total)}</td>` +
    `<td>${num(p.matching)}</td>` +
    `<td>${pct(p.rate)}</td>` +
    `<td>${num(p.noMatch)}</td></tr>`), 'Daily engagement counts'));
}

function updateMarketScrollHint() {
  const el = $('market-table').querySelector('.table-scroll');
  $('market-scroll-hint').hidden = !(el && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1);
}

function renderMarkets() {
  text('market-note', AUDIENCES[report.filters.audience] + ' · all covered markets · select a market to explore.');
  const markets = Object.keys(MARKETS).filter(m => m !== 'ALL').map(m => {
    const row = getTotal(m, report.filters.audience);
    return {
      m,
      s: row ? summarise(row, mask) : null
    };
  });
  const order = $('market-sort').value;
  markets.sort((a, b) => {
    if (order === 'market') return a.m.localeCompare(b.m);
    if (!a.s || !b.s) return a.s ? -1 : b.s ? 1 : a.m.localeCompare(b.m);
    if (order === 'count') return b.s.matching - a.s.matching;
    return (order === 'rate-asc' ? 1 : -1) * ((a.s.rate ?? -1) - (b.s.rate ?? -1));
  });
  const body = markets.map(({
    m,
    s
  }) => {
    const label = escapeHTML(MARKETS[m] + (['FR', 'IT'].includes(m) ? ' *' : '')),
      active = report.filters.market === m;
    return `<tr class="${active ? 'selected-market' : ''}">` +
      `<td class="market-table-label">${s ? `<button type="button" class="text-button market-link" data-market="${m}" ${active ? 'aria-current="true"' : ''}>${label}</button>` : label}</td>${s ? (`<td>${num(s.total)}</td>` +
        `<td>${num(s.matching)}</td>` +
        `<td>` +
        `<div class="market-rate">${bar(s.matching, s.total)}<strong>${pct(s.rate)}</strong></div></td>` +
        `<td>${num(s.noMatch)}</td>`) : '<td colspan="4" class="muted">Not covered</td>'}</tr>`;
  });
  html('market-table', table(['Market', 'Marketable', 'Matching', 'Engagement %', 'No matching signal'], body, 'Market comparison') +
    '<p class="market-table-note">* Journey open and click tracking is disabled in France and Italy. All EMEA includes the ten covered markets only.</p>');
  $('market-table').querySelectorAll('[data-market]').forEach(el => el.addEventListener('click', () => navigate({
    market: el.dataset.market
  })));
  updateMarketScrollHint();
}

function renderAudiences() {
  text('audience-note', MARKETS[report.filters.market] + ' · both audience types, regardless of the selected audience filter.');
  html('audience-comparison', '<div class="engagement-compare">' + ['MEMBER', 'NON_MEMBER'].map(a => {
    const row = getTotal(report.filters.market, a);
    if (!row) return '';
    const s = summarise(row, mask);
    return `<div>` +
      `<div class="metric-label">` +
      `<span class="${report.filters.audience === a ? 'comparison-selected' : ''}">${AUDIENCES[a]}</span> <strong>${pct(s.rate)}</strong></div>${bar(s.matching, s.total)}<p class="compare-caption">${num(s.matching)} of ${num(s.total)} eligible email addresses</p></div>`;
  }).join('') + '</div>');
}

function render() {
  refreshLinks();
  updateSignals();
  text('scope-title', [
    labelPeriod(report.period),
    report.filters.market === 'ALL' ? 'All EMEA (10 covered markets)' : MARKETS[report.filters.market],
    AUDIENCES[report.filters.audience]
  ].join(' · '));
  text('dates', report.selected ? 'Snapshot ' + fmt(report.selected.date) : 'No available snapshot');
  $('engagement-content').hidden = !report.selected;
  $('unavailable').hidden = Boolean(report.selected);
  $('export').disabled = !report.selected;
  if (!report.selected) {
    const marketMissing = report.emptyReason === 'MARKET_UNAVAILABLE';
    const heading = marketMissing ? 'Market not covered' : 'No engagement snapshot available';
    const explanation = marketMissing
      ? 'The engagement source currently covers ten EMEA markets. ' +
        'Czechia and Slovakia do not have engagement data in this report. Select another market to continue.'
      : 'No engagement history has been published for this reporting period yet. ' +
        'History is collected from 11 December 2026. Select another period if available.';
    html('unavailable', '<h2>' + heading + '</h2><p class="unavailable-detail">' + explanation + '</p>');
    return;
  }
  const tracking = $('tracking-note'),
    allMarkets = report.filters.market === 'ALL';
  tracking.hidden = !['ALL', 'FR', 'IT'].includes(report.filters.market);
  tracking.classList.toggle('coverage-note', allMarkets);
  tracking.textContent = allMarkets ? 'France and Italy: recorded email engagement may be understated because Journey open and click tracking is disabled. Opens and clicks may include automated activity.' : 'Journey open and click tracking is disabled in ' +
    MARKETS[report.filters.market] +
    '. Recorded email engagement may be understated. Opens and clicks may include automated activity.';
  const s = summarise(report.selected, mask);
  text('overview-note', 'Marketable BAU audience · ' + fmt(report.selected.date));
  html('engagement-kpis', [
    kpi('Marketable BAU audience', num(s.total), 'Eligible email addresses'),
    kpi('Engagement rate', pct(s.rate), num(s.matching) + ' matching email addresses', true),
    kpi('No matching signal', num(s.noMatch), pct(ratio(s.noMatch, s.total)) + ' of eligible audience'),
    kpi('Email reach (180 days)', pct(ratio(s.sent, s.total)), num(s.sent) + ' with a recorded send')
  ].join(''));
  renderDistribution(s);
  renderSignals(s);
  renderTrend();
  renderMarkets();
  renderAudiences();
}

function applyPreviewSelection() {
  report.period = report.periods.find(p => p.PeriodType === report.filters.period);
  const rows = previewSource[report.period.PeriodKey] || [];
  report.totals = rows.filter(r => r.type === 'TOTAL');
  report.selected = getTotal(report.filters.market, report.filters.audience) || null;
  report.trend = rows.filter(r => r.type === 'DAY' && r.market === report.filters.market && r.audience === report.filters.audience).sort((a, b) => a.date.localeCompare(b.date));
  report.emptyReason = report.selected ? null : report.coverageMarkets.includes(report.filters.market) ? 'NO_SNAPSHOT' : 'MARKET_UNAVAILABLE';
}
