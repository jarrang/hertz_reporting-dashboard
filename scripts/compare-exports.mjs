// Read freshly exported HTML locally. Never evaluate input, print keys or write the source.
import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {root,output,expected,sha256,assemble} from './build-pages.mjs';

// Historical comparisons can recognise older inputs. A release check must reject them.
const args = process.argv.slice(2);
const releaseOnly = args[0] === '--release';
if (releaseOnly) args.shift();
const [folder] = args;
if (!folder || args.length !== 1 || folder.startsWith('--')) {
  console.error('Usage: node scripts/compare-exports.mjs [--release] "/path/to/five-exports"');
  process.exit(2);
}
const inputs=JSON.parse(readFileSync(join(root,'sfmc/releases/2026-12-12.json'),'utf8')).views;
const found=new Map();
let invalid=0;
const pattern=/(var hertzGatewayExpected\s*=\s*['"])([^'"]+)(['"])/g;

let files;
try {
  files = readdirSync(resolve(folder),{withFileTypes:true});
} catch {
  console.error('Cannot read the export folder. Check the path and permissions.');
  process.exit(2);
}

for(const f of files) {
  if(!f.isFile() || !/\.html?$/i.test(f.name))continue;
  let raw;
  try {
    raw=readFileSync(join(folder,f.name),'utf8');
  } catch {
    invalid++;
    continue;
  }
  const view=raw.match(/var VIEW\s*=\s*['"]([a-z-]+)['"]/);
  const values=Array.from(raw.matchAll(pattern));
  if(!view || !expected.includes(view[1]) || values.length!==1) {
    invalid++;
    continue;
  }
  const id=view[1];
  if(found.has(id)) {
    found.set(id,'CHECK | duplicate view');
    continue;
  }
  const key=values[0][2];
  const placeholder='REPLACE_WITH_PRIVATE_GATEWAY_KEY';
  if(key!==placeholder && !/^[a-f0-9]{64}$/.test(key)) {
    found.set(id,'CHECK | unrecognised placeholder format');
    continue;
  }
  const hash=sha256(raw.replace(pattern,(_,before,value,after)=>before+placeholder+after));
  const baseline=inputs[id];
  const current=assemble(id);
  const stored=sha256(readFileSync(join(output,current.file)));
  let result='CHECK | different source';
  if(current.sha256!==stored)result='CHECK | rebuild the candidate';
  else if(hash===current.sha256)result='MATCH | generated release';
  else if(hash===baseline.reviewSha256)result='MATCH | pre-refactor review input';
  else if(hash===baseline.originalUploadSha256)result='CHECK | original upload predates reviewed changes';
  else if(hash===baseline.backupSha256 || hash===baseline.mainSha256)result='CHECK | older GitHub snapshot';
  if(key===placeholder)result+=' | sanitised input';
  if(releaseOnly && result!=='MATCH | generated release') {
    result = result.replace(/^MATCH /,'CHECK ');
  }
  found.set(id,result);
}

for(const id of expected) {
  const status=found.get(id)||'CHECK | export missing';
  console.log(id+' | '+status);
  if(!status.startsWith('MATCH'))process.exitCode=1;
}
if(invalid) {
  console.log('CHECK | '+invalid+' unidentified or unreadable HTML file(s)');
  process.exitCode=1;
}
if(releaseOnly) console.log(process.exitCode ? 'CHECK | Release source comparison incomplete or different.' : 'PASS | All five configured exports match the generated source after key removal.');
console.log('Comparison covers source only. It cannot establish live publication or a working gateway.');
