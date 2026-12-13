// Optional migration check. compare-baseline.mjs verifies both reference hashes and
// ordinary display scenarios before running the extra filter combinations here.
import assert from 'node:assert/strict';
import {config} from '../scripts/build-pages.mjs';
import {simulate} from './fixtures.mjs';

function* selections(id) {
  const email = config.views[id].area === 'EMAIL_BAU';
  const markets = Object.keys(config.markets).filter(key => key !== 'UNKNOWN');
  for (const period of ['MONTH', 'QUARTER', 'YTD']) {
    for (const market of markets) {
      for (const audience of ['ALL', 'MEMBER', 'NON_MEMBER']) {
        const tiers = id === 'database' && audience !== 'NON_MEMBER' ? Object.keys(config.tiers) : ['ALL'];
        for (const tier of tiers) {
          for (const stage of email ? ['ALL', 'PNT', 'RM'] : ['ALL']) {
            yield {period, market, audience, tier, stage};
          }
        }
      }
    }
  }
}

// The default GA4 key omits the three scope values. Every other key needs all three.
function rankingKey(query, period) {
  const {market, audience, stage} = query;
  const prefix = [query.period, period.PeriodStart, period.DataThrough].join('|');
  const suffix = [market, audience[0], stage[0]].join('|');
  return suffix === 'ALL|A|A' ? prefix : prefix + '|' + suffix;
}

export function compareFilters(id, original, candidate) {
  const keys = new Set();
  let cases = 0;
  for (const query of selections(id)) {
    const options = {query, count:430};
    const before = simulate(id, options, original);
    const {calls, payload} = simulate(id, options, candidate);
    const label = id + ' / ' + JSON.stringify(query);
    assert.deepEqual(calls, before.calls, label);
    assert.deepEqual(payload, before.payload, label);
    assert.equal(payload.ok, true, label);
    for (const [key, value] of Object.entries(payload.filters)) assert.equal(value, query[key], label);
    assert.equal(payload.period.PeriodType, query.period, label);
    assert.equal(calls[0].filters.Status, 'READY', label);
    assert.equal(calls[1].filters.Area, config.views[id].area, label);

    const scope = 'M=' + query.market + '|A=' + query.audience;
    const email = config.views[id].area === 'EMAIL_BAU';
    const primary = scope + (email ? '|K=BAU|S=' + query.stage : '|T=' + query.tier);
    if (id !== 'engagement') {
      assert.equal(calls.find(c => c.filters.ScopeKey).filters.ScopeKey, primary, label);
    }
    for (const {de, filters} of calls.slice(1)) {
      if (de === config.de.rankings) continue;
      assert.equal(filters.RunID, 'DEMO', label);
      if (de === config.de.period) continue;
      assert.equal(filters.PeriodKey, payload.period.PeriodKey, label);
      if (email) assert.equal(filters.ScopeKey, primary, label);
      if (de === config.de.acquisition || (de === config.de.engagement && filters.RowType === 'DAY')) {
        assert.equal(filters.ScopeKey, scope, label);
      }
    }
    if (id === 'campaigns') {
      const rankings = calls.filter(c => c.de === config.de.rankings);
      assert.equal(rankings.length, 2, label);
      const key = rankingKey(query, payload.period);
      assert.equal(rankings[0].filters.SnapshotKey, key, label);
      keys.add(key);
    }
    if (id === 'engagement') {
      assert.equal(payload.emptyReason === 'MARKET_UNAVAILABLE', !config.engagementMarkets.includes(query.market), label);
    }
    cases++;
  }
  if (id === 'campaigns') assert.equal(keys.size, cases, 'Repeated ranking key across different filters');
  console.log(id + ' | ' + cases + ' filter combinations matched');
  return cases;
}
