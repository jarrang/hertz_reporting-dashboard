// Generate an optional SFMC Preview diagnostic with no live adapter, key or remote reads.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assemble,config,expected,root} from './build-pages.mjs';
import {simulate,server,sample} from '../tests/fixtures.mjs';

const checks = {
  overview: 'data.total.Delivered === 99 && data.topCampaigns.length === 2 && data.topRevenue.length === 2 && data.stageTotals.length === 2',
  campaigns: "data.campaigns.length === 2 && data.campaigns[1].GA4PurchaseRevenue === -14.35",
  database: 'data.marketableComposition.MemberCount === 45 && data.marketableComposition.NonMemberCount === 25',
  'audience-health': 'data.sources.length === 2 && data.acquisitionTotal.SubscriberCount === 4',
  engagement: 'data.totals.length === 33 && data.selected.bins.length === 32 && data.trend.length === 2'
};


// Generate the 32 engagement bins in SSJS to keep the Preview page small.
const demo = `function demoScope(m,a,d) {
  var row = {
    MarketCode:m, AudienceType:a, ScopeKey:"M="+m+"|A="+a, DefinitionVersion:"1.0",
    RowType:d ? "DAY" : "TOTAL", RowKey:d ? "DAY:"+d : "TOTAL", SnapshotDate:d || "2026-12-12"
  };
  var factor = (m === "ALL" ? 10 : 1) * (a === "ALL" ? 2 : 1);
  for (var n = 0; n < 32; n++) {
    var k = n % 16;
    row["S"+Math.floor(n / 16)+"M"+(k < 10 ? "0" : "")+k] = factor * (n+1);
  }
  return row;
}
function demoTotals() {
  var rows = [];
  var markets = ${JSON.stringify(config.engagementMarkets)};
  for (var k = 0; k < markets.length; k++) {
    rows.push(demoScope(markets[k],"ALL",""));
    rows.push(demoScope(markets[k],"MEMBER",""));
    rows.push(demoScope(markets[k],"NON_MEMBER",""));
  }
  return rows;
}
`;

function sampleRows(call, opts) {
  let rows = sample(call.de, call.filters, opts);
  if (call.de === config.de.engagement) {
    if (call.filters.RowType === 'DAY') {
      return '[' + rows.map(row => 'demoScope("ALL","ALL","' + row.SnapshotDate + '")').join(',') + ']';
    }
    return 'demoTotals()';
  }
  if (call.de === config.de.insight) {
    const fields = new Set('JobID SendStage Sends Delivered UniqueClicks UniqueOpens RowKey RowType SortOrder GA4MatchStatus GA4PurchaseRevenue'.split(' '));
    rows = rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => fields.has(key))));
  }
  return '[\n' + rows.map(row => JSON.stringify(row)).join(',\n') + '\n]';
}

// A separate server block for each reader keeps any failure local to that view.
function testSource(id, index) {
  const html = assemble(id).text;
  const opts = {count:2};
  const {env,calls} = simulate(id,opts,html);
  const reader = server(html).split('/* 03 / Read one published run */')[1].split('/* 04 / Native Marketing Cloud functions */')[0].trim();
  assert(reader.includes('function loadHertzReport('));
  const settings = JSON.stringify({...env.CONFIG, urls:{}}, null, 2);
  const readings = calls.filter(c => c.de !== config.de.rankings);
  const steps = readings.map(c => `{de:${JSON.stringify(c.de)},limit:${c.limit},rows:${sampleRows(c, opts)}}`).join(',\n');
  const n = index + 1;
  const script = `function hertzReader${n}() {
var VIEW = "${id}";
var settings = ${settings};
${id === 'engagement' ? demo : ''}var steps = [
${steps}
];
var trace = [];
var invalidRead = [];
function useSample(de, limit) {
  var item = steps[trace.length];
  trace.push(de);
  if (!item || item.de !== de || item.limit !== limit) {
    invalidRead.push(1);
    throw new Error("INVALID_SAMPLE_READ");
  }
  return item.rows;
}
function noFilter() { return ""; }
function unchanged(value) { return value; }
var fixture = {param:noFilter, date:unchanged, timestamp:unchanged, read:useSample};
${reader}
try {
  var data = loadHertzReport(fixture, settings, VIEW, true);
  if (invalidRead.length || trace.length !== steps.length) return "CHECK | ${id} | sample reads " + trace.length + " of " + steps.length;
  if (data.ok && ${checks[id]}) return "PASS | ${id}";
  return "CHECK | ${id} | figures";
} catch (readerError) {
  return "CHECK | ${id} | reader after " + trace.length + " of " + steps.length + " sample reads";
}
}
try {
  Platform.Response.Write(hertzReader${n}());
} catch (setupError${n}) {
  Platform.Response.Write("CHECK | ${id} | setup or output");
}`;
  assert(!/%%|Platform\.(?!Response\.Write)|<\/script|https?:|Gateway|_messagecontext|\.shift\(/i.test(script));
  return script;
}

function run(blocks) {
  const lines = [];
  const context = {Platform:{Response:{Write:line => lines.push(line)}}};
  runInNewContext(blocks.join('\n'), context, {timeout:2000});
  return lines;
}

export function preview() {
  const scripts = expected.map(testSource);
  const labels = expected.map(id => 'PASS | ' + id);
  assert.deepEqual(run(scripts), labels);
  for (const [index, id] of expected.entries()) {
    const bad = scripts.slice();
    bad[index] = bad[index].replace('{de:"RPT_UI_Run"', '{de:"broken"');
    const lines = run(bad);
    assert(lines[index].startsWith('CHECK | ' + id + ' | reader after 1 of '));
    assert.deepEqual(lines.filter((_, i) => i !== index), labels.filter((_, i) => i !== index));
    const failed = scripts[index].replace('if (data.ok &&', 'if (false &&');
    assert.deepEqual(run([failed]), ['CHECK | ' + id + ' | figures']);
  }
  const tags = scripts.map(js => '<pre><script runat="server">\n' + js + '\n</script></pre>\n').join('');
  const label = config.release === '2026.12.13-rc2' ? 'RC2' : config.release;
  assert(/^[a-z0-9._-]+$/i.test(label));
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8">
<meta name="robots" content="noindex,nofollow"><title>Hertz | Reader checks v2</title>
<style>body{font:16px/1.5 Arial,sans-serif;max-width:680px;margin:6%;border-top:6px solid #fc0;color:#222}h1{font-size:24px}pre{font:15px/1.5 monospace;background:#f6f6f4;padding:10px 16px;margin:6px 0;white-space:pre-wrap}</style>
</head><body><h1>Hertz | Reader checks v2</h1>
<p>${label} &middot; Sample rows only. Leave this diagnostic unpublished.</p>
${tags}<p>Look for one PASS per test. Live lookups, access and the separate GA4 rankings feed are outside these checks.</p>
</body></html>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const text = preview();
  mkdirSync(join(root,'checks'),{recursive:true});
  writeFileSync(join(root,'checks/Hertz-Reader-Checks.txt'),text);
  console.log('Built checks/Hertz-Reader-Checks.txt. Five reader checks and ten failure simulations passed. Leave unpublished.');
}
