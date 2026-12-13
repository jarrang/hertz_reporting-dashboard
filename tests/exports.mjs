import assert from 'node:assert/strict';
import {display} from './display.mjs';

// All columns are quoted. Parse escaped quotes, commas and line breaks inside a field.
async function csv(download) {
  const raw=Buffer.from(await download.blob.arrayBuffer()).toString('utf8');
  assert.equal(raw[0],'\ufeff');
  assert.equal(raw.lastIndexOf('\ufeff'),0);
  const rows=[[]];
  let pos=1;
  const field=/"((?:[^"]|"")*)"(,|\r\n|$)/y;
  while(pos<raw.length) {
    field.lastIndex=pos;
    const match=field.exec(raw);
    assert(match,'Malformed CSV at character '+pos);
    rows.at(-1).push(match[1].replaceAll('""','"'));
    if(match[2]==='\r\n')rows.push([]);
    pos=field.lastIndex;
  }
  assert(rows.every(row=>row.length===rows[0].length));
  return rows;
}

export async function checkExports() {
  const format=display('campaigns').sandbox.csvText;
  assert.equal(format([[-14.35,'-14.35',' =1+2',0,null]]),'\ufeff"-14.35","\'-14.35","\' =1+2","0",""');
  for(const id of ['campaigns','audience-health']) {
    const jobs=id==='campaigns';
    let files=0;
    for(const [count,page] of [[1,1],[25,1],[26,2],[430,8],[1001,41]]) {
      const query={period:'YTD',market:'FR',audience:'MEMBER',stage:'RM',page};
      const {el,requests,downloads}=display(id,{count,query});
      await el('export').events.click();
      const slice=await csv(downloads[0]);
      files++;
      assert.equal(requests.length,0);
      const offset=jobs?1:2;
      assert.equal(slice.length,offset+Math.min(25,count-25*(page-1)));
      if(count<=25)continue;
      await el('export-all').events.click();
      assert.equal(downloads.length,2,el('export-status').textContent);
      const all=await csv(downloads[1]);
      files++;
      assert.equal(requests.length,Math.ceil(count/25)-1);
      for(const {query,settings} of requests) {
        assert.equal(query.market,'FR');
        assert.equal(query.period,'YTD');
        assert.equal(query.stage,jobs?'RM':undefined);
        assert.equal(settings.credentials,'same-origin');
        assert.equal(settings.redirect,'error');
      }
      assert.equal(all.length,count+offset);
      assert.deepEqual(all[0],slice[0]);
      const start=offset+25*(page-1);
      assert.deepEqual(all.slice(start,start+25),slice.slice(offset));
      if(jobs) {
        assert.equal(all[0].length,37);
        assert(all.slice(1).every((r,i)=>Number(r[8])===10000+i));
        assert.equal(all[2][28],'PARTIAL');
        assert.equal(all[2][33],'-14.35');
        assert.equal(all[2][36],'3.128911');
        for(const row of all.slice(3,6)) assert(row.slice(29).every(value=>value===''));
        assert.equal(all[6][33],'0');
        assert.equal(all[6][34],'');
        assert.equal(all[13][9],"'=1+2");
        assert.equal(all[14][9],'réservations, "décembre"\nnext line');
      } else {
        assert.equal(all.filter(row=>row[8]==='TOTAL').length,1);
        assert.equal(all[1][13],String(count*2));
        assert(all.slice(2).every((row,i)=>row[15]==='Source '+i));
      }
    }
    const faults=['run','duplicate','filter','missing','offline','cancel'];
    if(!jobs)faults.push('total');
    for(const exportFault of faults) {
      const ui=display(id,{count:51,exportFault});
      const pending=ui.sandbox.exportAllResults();
      if(exportFault==='cancel')ui.sandbox.cancelFullExport();
      await pending;
      assert.equal(ui.downloads.length,0,exportFault);
      assert.match(ui.el('export-status').textContent,/No CSV/);
    }
    console.log(id+' | '+files+' CSVs parsed through 1,001 records, '+faults.length+' interrupted exports withheld');
  }
}
