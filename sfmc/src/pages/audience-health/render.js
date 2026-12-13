function health() {
  const a = report.audienceTotal,
    total = report.acquisitionTotal;
  html('health-kpis', [
    kpi('Marketable database', num(a.MarketableCount), 'Snapshot ' + fmt(a.SnapshotDate), '', true),
    kpi('Non-marketable database', num(nonMarketable(a)), 'Stored minus marketable'),
    kpi('New stored subscribers', num(total.SubscriberCount), 'Gross S.Check acquisition in selected period')
  ].join(''));
  html('marketability', bar('Marketable', a.MarketableCount, a.StoredCount) +
    bar('Non-marketable', nonMarketable(a), a.StoredCount, '#a5a596') +
    '<p class="footnote">Consent and publication-list eligibility, before upcoming-reservation suppression. Snapshot ' +
    escapeHTML(fmt(a.SnapshotDate)) +
    '.</p>');
  html('source-table', table(['Source system', 'Source code', 'New stored subscribers', 'Share'], report.sources.map(r => `<tr>` +
    `<td>${escapeHTML(r.SourceSystem)}</td>` +
    `<td style="text-align:left">${escapeHTML(r.SourceCode)}</td>` +
    `<td>${num(r.SubscriberCount)}</td>` +
    `<td>${pct(ratio(r.SubscriberCount, total.SubscriberCount))}</td></tr>`), 'Raw acquisition sources') +
    '<p class="footnote panel-content">New stored records, not new email opt-ins. Source values retain their original business meaning.</p>');
  pagination('source');
  $('export').disabled = false;
}
