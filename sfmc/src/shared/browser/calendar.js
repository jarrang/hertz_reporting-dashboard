// One position per calendar day or month, regardless of how many rows were returned.
// A missing row and an undefined metric both interrupt the line. Zero is a value.
const trendMonth = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  timeZone: 'UTC'
});
const trendMonthYear = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
});
const trendCompact = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 1
});

function trendDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === iso ? d : null;
}

function calendarSeries(rows, period, daily, snapshot, getValue) {
  const first = trendDate(period.PeriodStart);
  const last = trendDate(snapshot ? period.ClosingSnapshotDate || period.DataThrough : period.DataThrough);
  if (!first || !last || last < first) return null;
  const slot = d => daily ? d.getTime() / 86400000 : d.getUTCFullYear() * 12 + d.getUTCMonth();
  const start = slot(first),
    length = slot(last) - start + 1;
  if (length > (daily ? 31 : 12)) return null;
  const points = Array.from({
    length
  }, (_, i) => {
    const d = daily ? new Date((start + i) * 86400000) : new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1));
    const month = trendMonthYear.format(d);
    return {
      label: daily ? String(d.getUTCDate()) : trendMonth.format(d),
      date: daily ? fmt(d.toISOString().slice(0, 10)) : month,
      row: null,
      value: null
    };
  });
  for (const row of rows) {
    const iso = snapshot ? row.SnapshotDate : row.BucketDate;
    const d = trendDate(iso);
    if (!d || d < first || d > last) return null;
    const point = points[slot(d) - start];
    if (!point || point.row) return null;
    point.row = row;
    if (snapshot) point.date = fmt(iso);
    const v = getValue(row);
    if (Number.isFinite(v) && v >= 0) point.value = v;
  }
  return points;
}

function lineChart(points, percentage, label, width) {
  const valid = points.filter(p => p.value !== null);
  const valueText = v => percentage ? pct(v) : num(v);
  if (valid.length === 1) {
    const p = valid[0];
    return `<div class="trend-single">` +
      `<strong>${escapeHTML(valueText(p.value))}</strong>` +
      `<span>${escapeHTML(p.date)} · Only available value</span></div>`;
  }
  const w = Math.max(220, Math.min(1100, Math.round(width || 680))),
    h = w < 440 ? 186 : 218;
  const left = w < 440 ? 55 : 66,
    right = 22,
    bottom = h - 32,
    top = 17;
  const peak = Math.max(...valid.map(p => p.value));
  // Use integer ticks for small counts and show enough precision for low rates.
  const step = percentage ? peak ? peak * 1.12 / 3 : 0.01 : Math.max(1, Math.ceil(peak * 1.12 / 3));
  const limit = step * 3;
  const rateTicks = new Intl.NumberFormat('en-GB', {
    style: 'percent',
    maximumSignificantDigits: 3
  });
  const tick = v => percentage ? rateTicks.format(v) : trendCompact.format(v);
  const x = i => left + (w - left - right) * i / (points.length - 1);
  const y = v => bottom - v / limit * (bottom - top);
  const description = label + '. ' + valid.length + ' of ' + points.length + ' values available. See the table for exact figures.';
  let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHTML(description)}"><title>${escapeHTML(label)}</title>`;
  for (let i = 0; i <= 3; i++) {
    const v = i * step;
    svg += `<line x1="${left}" x2="${w - right}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e5de"/>` +
      `<text x="${left - 9}" y="${y(v) + 4}" text-anchor="end" fill="#63635e" font-size="11">${tick(v)}</text>`;
  }
  let path = '',
    markers = '',
    connected = false;
  points.forEach((p, i) => {
    if (p.value === null) {
      connected = false;
      return;
    }
    const cx = x(i),
      cy = y(p.value);
    path += (connected ? 'L' : 'M') + cx + ',' + cy + ' ';
    connected = true;
    markers += `<circle cx="${cx}" cy="${cy}" r="${w < 400 && points.length > 20 ? 2.2 : 3.2}" fill="#0a7986">` +
      `<title>${escapeHTML(p.date + ' · ' + valueText(p.value))}</title></circle>`;
  });
  svg += `<path d="${path}" stroke="#0a7986" stroke-width="2.5" stroke-linejoin="round" fill="none"/>` + markers;
  const intervals = Math.min(points.length - 1, Math.max(1, Math.floor((w - left - right) / 52)), 11);
  for (let i = 0; i <= intervals; i++) {
    const pos = Math.round(i * (points.length - 1) / intervals);
    svg += `<text x="${x(pos)}" y="${h - 9}" text-anchor="middle" fill="#63635e" font-size="11">${escapeHTML(points[pos].label)}</text>`;
  }
  return svg + '</svg>';
}

function drawTrend(id, points, percentage, label, unit, emptyMessage) {
  const box = $(id),
    legend = $(id + '-legend');
  const count = points ? points.filter(p => p.value !== null).length : 0;
  if (legend) {
    legend.hidden = count < 2;
    legend.textContent = count >= 2 && count < points.length ? 'Gaps mark ' + unit + ' without a value.' : '';
  }
  const render = () => {
    if (!count) return;
    const width = box.clientWidth;
    html(id, lineChart(points, percentage, label, width ? width - (width < 400 ? 20 : 40) : 680));
  };
  if (box.trendObserver) box.trendObserver.disconnect();
  if (box.trendFrame != null) cancelAnimationFrame(box.trendFrame);
  box.trendFrame = null;

  if (!points) {
    html(id, '<p class="empty">The trend is unavailable because the reporting dates could not be verified.</p>');
  } else if (!count) {
    html(id, '<p class="empty">' + escapeHTML(emptyMessage) + '</p>');
  } else {
    render();
  }

  // Redrawing inside the resize callback can change the observed height.
  // Queue one repaint and cancel it if the metric changes before the next frame.
  if (count >= 2 && typeof ResizeObserver === 'function') {
    let width = box.clientWidth;
    box.trendObserver = new ResizeObserver(() => {
      if (!box.clientWidth || box.clientWidth === width || box.trendFrame !== null) return;
      box.trendFrame = requestAnimationFrame(() => {
        box.trendFrame = null;
        width = box.clientWidth;
        if (width) render();
      });
    });
    box.trendObserver.observe(box);
  }
}
