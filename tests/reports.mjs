import assert from 'node:assert/strict';
import {display} from './display.mjs';
import {sample, simulate} from './fixtures.mjs';
import {expected, config} from '../scripts/build-pages.mjs';

export function checkPages(verbose=false) {
  for (const id of expected) {
    for (const [header,allowed] of [['',false],['b'.repeat(64),false],['a'.repeat(64),true]]) {
      const run=simulate(id,{header,fault:'noRun'});
      assert.equal(run.authorised,allowed?'1':'0',id+' / access');
      assert.equal(run.calls.length,allowed?1:0,id+' / pre-authorisation read');
      assert.equal(run.payload.error,allowed?'NO_READY_RUN':'ACCESS_REQUIRED');
      assert.match(run.headers['Cache-Control'],/no-store/);
    }
    for(const period of ['MONTH','QUARTER','YTD']) {
      const query={period,market:'FR',audience:'MEMBER',stage:'RM'};
      const {payload,calls}=simulate(id,{query});
      assert.equal(payload.ok,true,id+' / '+period);
      assert.equal(payload.period.PeriodType,period);
      assert.equal(calls[0].filters.Status,'READY');
      assert.equal(calls[1].filters.Area,config.views[id].area);
      for(const {de,filters} of calls.slice(1)) {
        if(de==='RPT_GA4_CampaignRankings')continue;
        assert.equal(filters.RunID,'DEMO',de);
        if(de!=='RPT_UI_Period')assert.equal(filters.PeriodKey,period+'2026');
      }
      const ui=display(id,{query});
      assert.equal(ui.el('report').hidden,false,id+' / '+ui.el('load-error').textContent);
      assert.equal(ui.links.length,6);
      assert(ui.links.every(x=>new URL(x.href).searchParams.get('market')==='FR'));
      ui.el('definitions').events.click();
      assert.equal(ui.el('dialog').open,true);
      ui.el('close-dialog').events.click();
      assert.equal(ui.el('dialog').open,false);
    }
    const broken=simulate(id,{fault:'period'});
    assert.equal(broken.payload.error,'REPORT_UNAVAILABLE');
    assert(!broken.json.includes('PERIODS_UNAVAILABLE'));
    const events=[];
    const fixture={
      param:()=>'', date:value=>value, timestamp:value=>value,
      issue:(section,code)=>events.push(section+' / '+code),
      read:(de,limit,order,pairs)=>sample(de,Object.fromEntries(pairs),{fault:'period'})
    };
    const {env}=broken;
    assert.throws(()=>env.loadHertzReport(fixture,env.CONFIG,id,true),/PERIODS_UNAVAILABLE/);
    if(verbose)console.log(id+' | periods / PERIODS_UNAVAILABLE');
    if(id==='database') {
      fixture.read=(de,limit,order,pairs)=>sample(de,Object.fromEntries(pairs),{fault:'split'});
      env.loadHertzReport(fixture,env.CONFIG,id,true);
      assert.deepEqual(events,['database.composition / COMPOSITION_UNAVAILABLE']);
      if(verbose)console.log('database | '+events[0]);
    }
    const badDisplay=display(id,{},undefined,{ok:false,error:'INTERNAL_SAMPLE'});
    assert.equal(badDisplay.el('report').hidden,true);
    assert(!badDisplay.el('load-error').textContent.includes('INTERNAL_SAMPLE'));
  }
  console.log('Five views | 15 access checks, 15 period and filter combinations, invalid period fallback');
}

export function checkTrends() {
  const overview=display('overview');
  const p=overview.data.period;
  const points=overview.sandbox.calendarSeries(overview.data.trend,p,true,false,r=>r.UniqueClicks);
  assert.equal(points.length,11);
  assert.equal(points[1].value,null);
  assert.equal(points[2].value,0);
  assert.equal(overview.sandbox.calendarSeries([...overview.data.trend,overview.data.trend[0]],p,true,false,()=>1),null);
  const db=display('database',{query:{period:'YTD'}});
  assert.equal(db.sandbox.exportRows()[1][14],100);
  db.location.hash='#population=MARKETABLE';
  db.windowEvents.hashchange();
  assert.equal(db.sandbox.exportRows()[1][14],70);
  assert.deepEqual(db.data.marketableComposition,{MemberCount:45,NonMemberCount:25});
  assert.equal(db.sandbox.makeURL('database').hash,'#population=MARKETABLE');
  assert.equal(db.sandbox.makeURL('overview').hash,'');
  const mismatch=display('database',{fault:'split',hash:'#population=MARKETABLE'});
  assert.deepEqual(mismatch.data.marketableComposition,{MemberCount:null,NonMemberCount:null});
  assert.match(mismatch.el('member-split').innerHTML,/unavailable/);
  assert.equal(simulate('database',{query:{audience:'NON_MEMBER',tier:'RG'}}).payload.filters.tier,'ALL');
  console.log('Overview and Database | gap, measured zero, duplicate date, population switch and invalid split');
}

export function checkEngagement() {
  const ui=display('engagement');
  const bins=fn=>Array.from({length:32},(_,i)=>fn(i));
  const samples=[...bins(k=>bins(i=>i===k?10:0)),bins(()=>0),bins(i=>i+1),bins(i=>((i*739)%46)*7)];
  let checked=0;
  for(const values of samples) {
    const sum=predicate=>values.reduce((n,value,i)=>n+(predicate(i%16,i)?value:0),0);
    for(let mask=1;mask<16;mask++) {
      const r=ui.sandbox.summarise({bins:values},mask);
      const total=sum(()=>true), matching=sum(m=>Boolean(mask&m));
      assert.deepEqual(JSON.parse(JSON.stringify(r)),{
        total,matching,other:sum(m=>m!==0&&!(m&mask)),sent:sum((m,i)=>i>=16),
        unengaged:values[16],insufficient:values[0],noMatch:total-matching,
        rate:total?matching/total:null,signalCounts:[1,2,4,8].map(bit=>sum(m=>m&bit)),
        commercialOnly:sum(m=>[4,8,12].includes(m))
      });
      checked++;
    }
  }
  assert(!ui.el('market').innerHTML.includes('UNKNOWN'));
  for(const market of ['CZ','SK']){
    const unsupported=display('engagement',{query:{market}});
    assert.equal(unsupported.data.emptyReason,'MARKET_UNAVAILABLE');
    assert.equal(unsupported.el('export').disabled,true);
  }
  assert.equal(simulate('engagement',{fault:'noSnapshot'}).payload.emptyReason,'NO_SNAPSHOT');
  assert.equal(simulate('engagement',{fault:'rollup'}).payload.ok,false);
  console.log('Engagement | '+checked+' signal checks, unavailable markets, empty snapshot and invalid rollup');
}

export function checkRankings() {
  const {payload,calls}=simulate('campaigns',{query:{period:'YTD',market:'FR',audience:'MEMBER',stage:'RM'}});
  const snapshots=calls.filter(c=>c.de==='RPT_GA4_CampaignRankings');
  assert.equal(snapshots.length,2,'EU and All share their one detail read');
  assert.equal(snapshots[0].filters.SnapshotKey,'YTD|2026-01-01|2026-12-11|FR|M|R');
  const ui=display('campaigns');
  const get=ui.sandbox.getGa4Days;
  const raw=payload.ga4CampaignRankings.eu[0].daysText;
  assert.equal(get(raw,Date.parse('2026-12-01'),'2026-12-11')[0][1],'12.34');
  for(const invalid of ['bad','[[30,"1.00",1]]','[[2,"1.00",1],[2,"2.00",2]]']){
    assert.equal(get(invalid,Date.parse('2026-12-01'),'2026-12-11'),null);
  }
  assert.equal(simulate('campaigns',{fault:'rankings'}).payload.ok,true);
  assert.equal(simulate('campaigns',{fault:'missing'}).payload.ok,false);
  console.log('Campaigns | scoped ranking key, detail reuse, deferred validation and unavailable rankings');
}
