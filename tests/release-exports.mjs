// Only generated inputs and disposable dummy values are used in these command-line tests.
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {root, expected} from '../scripts/build-pages.mjs';
import {source} from './fixtures.mjs';

const folder = mkdtempSync(join(tmpdir(), 'release comparison '));
const dummy = 'a'.repeat(64);
const put = (name, text) => writeFileSync(join(folder, name + '.html'), text);
const remove = name => rmSync(join(folder, name + '.html'));
const configured = id => source(id).replace('REPLACE_WITH_PRIVATE_GATEWAY_KEY',dummy);
let checks = 0;
function check(status, pattern, flags = ['--release']) {
  const result = spawnSync(process.execPath, [join(root,'scripts/compare-exports.mjs'), ...flags, folder], {encoding:'utf8'});
  assert(!result.stdout.includes(dummy) && !result.stderr.includes(dummy));
  assert.equal(result.status, status);
  assert.match(result.stdout, pattern);
  checks++;
}

try {
  for (const id of expected) put(id, configured(id));
  check(0, /PASS \| All five/);
  put('overview', source('overview'));
  check(1, /CHECK \| generated release \| sanitised input/);
  check(0, /MATCH \| generated release \| sanitised input/, []);
  put('overview', configured('overview')+' ');
  check(1, /different source/);
  put('overview', configured('overview').replace(dummy,'invalid'));
  check(1, /unrecognised placeholder/);
  remove('overview');
  check(1, /export missing/);
  put('overview', configured('overview'));
  put('copy', configured('overview'));
  check(1, /duplicate view/);
  put('copy', '<html>Rendered copy</html>');
  check(1, /unidentified/);
  remove('copy');
  check(0, /PASS \| All five/);
  console.log('Release export tests passed: ' + checks);
} finally {
  rmSync(folder, {recursive:true, force:true});
}
