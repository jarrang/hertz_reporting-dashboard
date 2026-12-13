function kpi(label, value, detail, delta = '', featured = false) {
  return `<article class="kpi ${featured ? 'featured' : ''}">` +
    `<div class="kpi-title">${escapeHTML(label)}</div>` +
    `<div class="kpi-value">${escapeHTML(value)}</div>` +
    `<div class="delta neutral-delta">${escapeHTML(delta)}</div>` +
    `<p class="kpi-detail">${escapeHTML(detail)}</p></article>`;
}

function table(head, body, label) {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${escapeHTML(label)}">` +
    `<table>` +
    `<thead>` +
    `<tr>${head.map(h => `<th scope="col">${escapeHTML(h)}</th>`).join('')}</tr></thead>` +
    `<tbody>${body.length ? body.join('') : `<tr><td colspan="${head.length}" class="empty">No results for these filters.</td></tr>`}</tbody></table></div>`;
}

function text(id, value) {
  if ($(id)) $(id).textContent = value;
}

function html(id, value) {
  if ($(id)) $(id).innerHTML = value;
}

function on(id, event, handler) {
  if ($(id)) $(id).addEventListener(event, handler);
}

function labelPeriod(p) {
  const year = p.PeriodStart?.slice(0, 4);
  return p.PeriodType === 'YTD' ? 'YTD ' + year : p.PeriodType === 'QUARTER' ? 'Q' + (Math.floor((Number(p.PeriodStart.slice(5, 7)) - 1) / 3) + 1) + ' ' + year : new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(p.PeriodStart + 'T00:00:00Z'));
}

function isReportStale(timestamp, now = Date.now()) {
  const instant = Date.parse(timestamp);
  return Number.isFinite(instant) && now - instant > STALE_AFTER_HOURS * 3600000;
}
