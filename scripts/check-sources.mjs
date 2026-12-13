// Local source checks only. No remote requests, credentials or publishing.
import './check-pages.mjs';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Script, runInNewContext } from 'node:vm';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const snapshot = JSON.parse(read('sfmc/cloudpages/snapshot.json'));
let scripts = 0;
let accessChecks = 0;

for (const page of snapshot.pages) {
  const source = read(`sfmc/cloudpages/${page.file}`);
  assert.equal(createHash('sha256').update(source).digest('hex'), page.sha256, `${page.file}: snapshot drift`);
  assert.equal((source.match(/REPLACE_WITH_PRIVATE_GATEWAY_KEY/g) || []).length, 1);
  assert(!/var hertzGatewayExpected\s*=\s*['"][0-9a-f]{64}['"]/.test(source), 'Private gateway key in source');
  assert(source.includes('%%[ IF @hertzReportingAuthorised == 1 THEN ]%%'));
  assert(source.trimEnd().endsWith('%%[ ELSE ]%%Access denied%%[ ENDIF ]%%'));
  const blocks = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const [index, block] of blocks.entries()) {
    if (/type="application\/json"/.test(block[1])) continue;
    new Script(block[2], { filename: `${page.file}:script-${index}` });
    scripts++;
  }
  const server = blocks.find(b => /runat="server"/.test(b[1]))[2];
  assert(!/\b(?:WSProxy|InvokeRetrieve|HTTP\.Get|HTTP\.Post)\b/.test(server), 'Unexpected remote API reader');
  assert(!/Platform\.Function\.(?:UpsertData|InsertData|DeleteData|UpdateData)\(/.test(server), 'Unexpected report-page write');

  // Exercise the real guard with a dummy key; no production key is stored here.
  for (const [label, supplied, authorised] of [
    ['missing', '', false], ['incorrect', 'b'.repeat(64), false], ['matching', 'a'.repeat(64), true]
  ]) {
    const variables = new Map();
    let reads = 0;
    const guarded = server.replace('REPLACE_WITH_PRIVATE_GATEWAY_KEY', 'a'.repeat(64));
    runInNewContext(guarded, { Platform: {
      Load() {},
      Request: { GetRequestHeader: () => supplied, GetQueryStringParameter: () => null },
      Response: { SetResponseHeader() {} },
      Variable: { SetValue: (k, v) => variables.set(k, v), GetValue: k => variables.get(k) },
      Function: { LookupOrderedRows() { reads++; return []; }, Stringify: JSON.stringify }
    } }, { timeout: 1000 });
    assert.equal(variables.get('@hertzReportingAuthorised'), authorised ? '1' : '0', `${page.file}: ${label} header`);
    assert.equal(reads, authorised ? 1 : 0, `${page.file}: ${label} lookup gating`);
    const payload = JSON.parse(variables.get('@hertzReportJSON'));
    assert.equal(payload.error, authorised ? 'NO_READY_RUN' : 'ACCESS_REQUIRED');
    accessChecks++;
  }
}

function walk(folder) {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(`${folder}/${e.name}`) : [`${folder}/${e.name}`]);
}
for (const path of walk('sfmc')) {
  if (path.startsWith('sfmc/cloudpages/')) continue;
  const source = read(path);
  if (extname(path) === '.gs') {
    new Script(source, { filename: path }); scripts++;
  } else if (path.endsWith('.ssjs.html')) {
    const blocks = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    assert(blocks.length, `${path}: missing script`);
    for (const b of blocks) { new Script(b[1], { filename: path }); scripts++; }
  } else if (path.endsWith('.json')) {
    JSON.parse(source);
  } else if (path.endsWith('worker-reporting-gateway.js')) {
    const result = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: source, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr); scripts++;
  }
}
assert(read('sfmc/ga4/ga4-ingest.ssjs.html').includes('REPLACE_WITH_INGEST_TOKEN_SHA256'));
new Script(read('docs/assets/reporting.js'), { filename: 'docs/assets/reporting.js' }); scripts++;
console.log(`Passed: ${snapshot.pages.length} page hashes, ${scripts} JavaScript syntax checks and ${accessChecks} access-gating cases.`);
console.log('Native SFMC SQL, live automation state and Cloudflare configuration are outside these checks.');
