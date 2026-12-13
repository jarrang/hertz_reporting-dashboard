// Optional one-off migration check against the original, sanitised 12 December inputs.
// Only execute files whose hash exactly matches the release record.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {root, expected, sha256} from '../scripts/build-pages.mjs';
import {source, simulate} from './fixtures.mjs';
import {display} from './display.mjs';
import {compareFilters} from './filter-matrix.mjs';

const directory=process.argv[2];
assert(directory,'Supply the directory containing the five sanitised reference files.');
const record=JSON.parse(readFileSync(join(root,'sfmc/releases/2026-12-12.json'),'utf8')).views;
const scenarios=[
  {},
  {query:{period:'YTD',market:'FR',audience:'MEMBER',stage:'RM',page:'2'}},
  {query:{period:'QUARTER',market:'GB',audience:'NON_MEMBER',tier:'RG'}},
  {query:{period:'WRONG',tier:'FAKE',stage:'WRONG',page:'99'}},
  {count:0},{count:1},{count:25},{count:51},
  {hash:'#population=MARKETABLE'},{hash:'#signals=3',width:345},
  ...['noRun','period','rollup','noSnapshot','split','missing','rankings','offline','revenue'].map(fault=>({fault}))
];

async function exercise(id,opts,html) {
  const {calls,payload}=simulate(id,opts,html);
  const result={calls,payload};
  if(!payload.ok)return result;

  const ui=display(id,opts,html,payload);
  assert(!ui.el('report').hidden,id+' / failed to render');
  ui.el('definitions').events.click();
  result.definitions=ui.el('dialog-body')?.innerHTML;
  if(id==='overview' && payload.topCampaigns.length)ui.sandbox.detail(0,'topCampaigns');
  if(id==='campaigns' && payload.campaigns.length)ui.sandbox.detail(0);
  if(!ui.el('export').disabled)ui.el('export').events.click();
  if(payload.pagination?.pages>1)await ui.sandbox.exportAllResults();

  result.downloads=await Promise.all(ui.downloads.map(async item=>[
    item.file,sha256(Buffer.from(await item.blob.arrayBuffer()))
  ]));
  result.links=ui.links.map(x=>x.href);
  result.display=Object.fromEntries([...ui.ids].filter(([key])=>key!=='report-data')
    .map(([key,el])=>[key,[el.innerHTML,el.textContent,el.hidden,el.disabled,el.value]]));
  return result;
}

let checks=0, displays=0, scopes=0;
for(const id of expected) {
  const ref=record[id];
  const old=readFileSync(join(directory,ref.file),'utf8');
  assert.equal(sha256(old),ref.reviewSha256,'Unexpected reference file for '+id);
  const fresh=source(id);
  if (process.argv.includes('--all-filters')) scopes += compareFilters(id, old, fresh);
  for(const scenario of scenarios) {
    const before=await exercise(id,scenario,old);
    const after=await exercise(id,scenario,fresh);
    assert.deepEqual(after,before,id+' / '+JSON.stringify(scenario));
    checks++;
    if(before.display)displays++;
  }
  console.log(id+' | '+scenarios.length+' comparisons passed');
}
console.log('PASS | '+checks+' payload and read comparisons, '+displays+' simulated displays including relevant downloads');
if (scopes) console.log('PASS | '+scopes+' additional filter comparisons');
