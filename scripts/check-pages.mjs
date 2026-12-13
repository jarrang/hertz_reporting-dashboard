// Read-only release and behaviour checks. Run from any directory with Node 22 or later.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {assemble, config, expected, output, root, sha256} from './build-pages.mjs';
import {preview} from './make-preview-check.mjs';
import {server} from '../tests/fixtures.mjs';
import {checkInsights} from '../tests/insights.mjs';
import {checkEngagement, checkPages, checkRankings, checkTrends} from '../tests/reports.mjs';
import {checkExports} from '../tests/exports.mjs';
import {checkBrowserBehaviour} from '../tests/browser-behaviour.mjs';

const verbose=process.argv.includes('--diagnose');
const release=JSON.parse(readFileSync(join(output,'snapshot.json'),'utf8'));

function inventory(pages, files) {
  assert.deepEqual(pages.map(p=>p.view).sort(),[...expected].sort(),'Check the five required view IDs');
  assert.deepEqual(pages.map(p=>p.file).sort(),files.filter(f=>f.endsWith('.html')).sort(),'Unexpected or missing HTML');
}

assert.equal(release.release,config.release,'Release ID mismatch');
const files=readdirSync(output);
inventory(release.pages,files);
assert.throws(()=>inventory(release.pages.slice(0,4),files));
assert.throws(()=>inventory(release.pages,[...files,'accidental-copy.html']));
assert.throws(()=>inventory([...release.pages,release.pages[0]],files));

for (const item of release.pages) {
  const page=readFileSync(join(output,item.file),'utf8');
  const fresh=assemble(item.view);
  assert.equal(fresh.file,item.file);
  assert.equal(sha256(page),item.sha256,item.view+' / generated file differs from snapshot');
  assert.equal(fresh.sha256,item.sha256,item.view+' / rebuild required');
  assert.equal(page.split('REPLACE_WITH_PRIVATE_GATEWAY_KEY').length,2);
  assert(page.includes('%%[ IF @hertzReportingAuthorised == 1 THEN ]%%'));
  assert(page.trimEnd().endsWith('%%[ ELSE ]%%Access denied%%[ ENDIF ]%%'));
  assert.equal(page.match(/data-page-link="/g).length,6);
  assert.equal(page.match(/aria-current="page" class="active"/g).length,1);
  assert.equal(page.match(/function (?:overview|campaigns|database|health|render)\(/g).length,1);
  assert(!/{{\w+}}/.test(page),'Unresolved build token');
  assert(!/<script[^>]+src=|<link[^>]+stylesheet/i.test(page),'Unexpected runtime dependency');
  assert(!/\b(?:WSProxy|InvokeRetrieve|HTTP\.Get|HTTP\.Post|UpsertData|InsertData|DeleteData|UpdateData)\b/.test(server(page)));
  assert(!/=>|\b(?:const|let|async|await)\b/.test(server(page)),'Modern syntax in an SSJS block');
}
console.log('Release '+release.release+' | inventory, five hashes, ten script blocks and source rebuild verified');
assert.equal(sha256(preview()), sha256(readFileSync(join(root,'checks/Hertz-Reader-Checks.txt'))),
  'Preview file has changed. Run node scripts/make-preview-check.mjs and review the differences.');
console.log('Preview v2 | five sample readers, five isolated read failures and five failed assertions');
checkPages(verbose);
checkInsights(verbose);
checkRankings();
checkTrends();
checkBrowserBehaviour();
checkEngagement();
await checkExports();
console.log('PASS | Local simulated checks only. Live release checks are recorded separately.');
