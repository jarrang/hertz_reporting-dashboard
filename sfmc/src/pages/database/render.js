let marketSort = 'market';

// Population is a browser selection. Keep the hash on Database links only.
function initPopulation() {
  options('population', [['STORED', 'Stored population'], ['MARKETABLE', 'Marketable population']], report.filters.population);
  document.querySelector('.skip')?.addEventListener('click', e => {
    e.preventDefault();
    $('overview').focus();
    $('overview').scrollIntoView();
  });
  on('population', 'change', e => {
    location.hash = e.target.value === 'MARKETABLE' ? 'population=MARKETABLE' : '';
  });
  window.addEventListener('hashchange', applyPopulation);
  on('market-sort', 'change', e => {
    marketSort = e.target.value;
    renderMarketTable();
  });
}
/* A browser-only view setting: do not send new query parameters to the gateway. */

function readPopulation() {
  return new URLSearchParams(location.hash.slice(1)).get('population') === 'MARKETABLE' ? 'MARKETABLE' : 'STORED';
}

function isMarketableView() {
  return report.page === 'database' && report.filters.population === 'MARKETABLE';
}

function selectedCount(row) {
  return isMarketableView() ? row.MarketableCount : row.StoredCount;
}

function populationLabel() {
  return isMarketableView() ? 'Marketable population' : 'Stored population';
}

function renderScope() {
  text('scope-title', [
    labelPeriod(report.period),
    MARKETS[report.filters.market],
    AUDIENCES[report.filters.audience],
    populationLabel()
  ].join(' · '));
}

function applyPopulation() {
  report.filters.population = readPopulation();
  if ($('population')) $('population').value = report.filters.population;
  renderScope();
  refreshPageLinks();
  database();
}

function marketableRate(row) {
  return row.StoredCount === null || row.MarketableCount === null || row.MarketableCount > row.StoredCount ? null : ratio(row.MarketableCount, row.StoredCount);
}

function marketRowsForView() {
  const rows = report.filters.market === 'ALL' ? [...report.markets] : [report.audienceTotal];
  return rows.sort((a, b) => {
    const name = String(a.MarketCode).localeCompare(String(b.MarketCode), 'en');
    if (marketSort === 'market') return name;
    const x = marketableRate(a),
      y = marketableRate(b);
    if (x === null) return y === null ? name : 1;
    if (y === null) return -1;
    return (marketSort === 'rate-asc' ? x - y : y - x) || name;
  });
}

function renderMarketTable() {
  const rows = marketRowsForView(),
    marketable = isMarketableView();
  const headings = marketable ? ['Market', 'Marketable', 'Stored', 'Non-marketable', 'Marketable %'] : ['Market', 'Stored', 'Members', 'Non-members', 'Marketable', 'Non-marketable', 'Marketable %'];
  html('market-table', table(headings, rows.map(r => {
    const label = MARKETS[r.MarketCode] || r.MarketCode,
      url = MARKETS[r.MarketCode] && r.MarketCode !== 'UNKNOWN' ? makeURL('database', {
        market: r.MarketCode,
        page: 1
      }) : null;
    const name = url ? `<a class="market-link" href="${escapeHTML(url.href)}" aria-label="${escapeHTML('View ' + label + ' database')}">${escapeHTML(label)}</a>` : escapeHTML(label);
    const counts = marketable ? [r.MarketableCount, r.StoredCount, nonMarketable(r)] : [r.StoredCount, r.MemberCount, r.NonMemberCount, r.MarketableCount, nonMarketable(r)];
    return `<tr><td>${name}</td>${counts.map(n => `<td>${num(n)}</td>`).join('')}<td>${pct(marketableRate(r))}</td></tr>`;
  }), 'Database by market - ' + populationLabel()));
}

function database() {
  const a = report.audienceTotal,
    marketable = isMarketableView(),
    total = selectedCount(a);
  const composition = marketable ? report.marketableComposition || {
    MemberCount: null,
    NonMemberCount: null
  } : a;
  const members = composition.MemberCount,
    nonMembers = composition.NonMemberCount;
  text('db-scope', populationLabel() +
    ' in S.Check at ' +
    fmt(a.SnapshotDate) + (
    marketable ? '. Consent and publication-list eligibility, before reservation suppression.' : '.'));
  const cards = [
    kpi(marketable ? 'Marketable database' : 'Stored database', num(total), marketable ? 'Before reservation suppression' : 'Hertz EMEA records in S.Check', '', true),
    kpi('Members', num(members), pct(ratio(members, total)) + ' of selected population'),
    kpi('Non-members', num(nonMembers), pct(ratio(nonMembers, total)) + ' of selected population')
  ];
  cards.push(marketable ? kpi('Stored database', num(a.StoredCount), 'Stored comparison · ' + pct(marketableRate(a)) + ' marketable') : kpi('Marketable database', num(a.MarketableCount), pct(marketableRate(a)) + ' of stored · before reservation suppression'));
  html('db-kpis', cards.join(''));
  text('member-split-scope', 'Share of the selected ' + (marketable ? 'marketable' : 'stored') + ' population');
  html('member-split', members === null || nonMembers === null ? '<p class="footnote">The marketable member split is unavailable for this published snapshot.</p>' : bar('Members', members, total, 'var(--ink)') + bar('Non-members', nonMembers, total, 'var(--gold)'));
  const tierRows = report.filters.tier !== 'ALL' ? [a] : report.tiers;
  text('tier-scope', marketable ? 'Marketable members · share of selected marketable members' : 'Stored members · share of selected stored members');
  html('tiers', tierRows.length ? tierRows.map(r => bar(TIERS[r.MembershipTierCode] || r.MembershipTierCode, marketable ? r.MarketableCount : r.MemberCount, members)).join('') : '<p class="footnote">No member tiers for this selection.</p>');
  text('db-trend-scope', (marketable ? 'Marketable' : 'Stored') + ' population · latest available snapshot in each month');
  const points = calendarSeries(report.snapshots, report.period, false, true, selectedCount);
  drawTrend('db-chart', points, false, populationLabel() + ' by month', 'months', 'No snapshot values for this selection.');
  const headings = marketable ? ['Snapshot date', 'Marketable', 'Stored'] : ['Snapshot date', 'Stored', 'Members', 'Non-members'];
  const history = (points || []).map(p => {
    const r = p.row;
    const cells = marketable ? [r?.MarketableCount, r?.StoredCount] : [r?.StoredCount, r?.MemberCount, r?.NonMemberCount];
    return `<tr><td>${escapeHTML(p.date)}${r ? '' : ' · No snapshot'}</td>${cells.map(v => `<td>${num(v)}</td>`).join('')}</tr>`;
  });
  html('db-chart-table', table(headings, history, 'Audience snapshot history - ' + populationLabel()));
  $('db-chart-table').closest('details').hidden = !points || !report.snapshots.length;
  text('market-scope', (marketable ? 'Marketable totals' : 'Stored totals') +
    ' respect the selected audience and tier. Marketable % is the share of stored records, before reservation suppression.');
  renderMarketTable();
  $('export').disabled = false;
}
