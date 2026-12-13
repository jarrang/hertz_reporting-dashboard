function bar(label, count, total, color = 'var(--teal)') {
  return `<div class="bar-row">` +
    `<div class="bar-label">` +
    `<span>${escapeHTML(label)}</span>` +
    `<strong>${num(count)} <small class="muted">${pct(ratio(count, total))}</small></strong></div>` +
    `<div class="bar-track">` +
    `<div class="bar-fill" style="width:${total ? Math.min(100, count / total * 100) : 0}%;background:${color}"></div></div></div>`;
}

function nonMarketable(r) {
  return r.StoredCount === null || r.MarketableCount === null || r.MarketableCount > r.StoredCount ? null : r.StoredCount - r.MarketableCount;
}
