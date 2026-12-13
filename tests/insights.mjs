import assert from 'node:assert/strict';
import {simulate, sample, insights} from './fixtures.mjs';

// Same scenarios as the v2 CloudPage diagnostic. Exercise the assembled reader.
// An attempted lookup is recorded before the test returns rows or throws.
const cases = {
  normal:'111', short:'111', empty:'111', noRevenue:'111', partial:'111', badOptional:'111',
  missingClick:'011', missingStage:'101', missingRevenue:'110',
  duplicateClick:'011', duplicateStage:'101', duplicateRevenue:'110',
  badClicks:'011', badStage:'101', badRevenue:'110', badType:'101', badKey:'011',
  badOrder:'101', hole:'110', unknown:'111', onlyRevenue:'001', onlyClicks:'100',
  onlyStage:'010', offline:'000'
};

function prepare(mode,count) {
  const rows = insights(count);
  switch(mode) {
    case 'noRevenue': rows.slice(-5).forEach(r=>r.JobID=null); break;
    case 'missingClick': rows.splice(1,1); break;
    case 'missingStage': rows.splice(5,1); break;
    case 'missingRevenue': rows.splice(8,1); break;
    case 'duplicateClick': rows[2].JobID=1; break;
    case 'duplicateStage': rows.push(rows[6]); break;
    case 'duplicateRevenue': rows[11].JobID=2; break;
    case 'badClicks': rows[3].UniqueClicks=-1; break;
    case 'badStage': rows[6].SendStage='PNT'; break;
    case 'badRevenue': rows[8].GA4PurchaseRevenue='broken'; break;
    case 'badType': rows[6].RowType='TOP_SEND'; break;
    case 'badKey': rows[0].RowKey='REVENUE:1'; break;
    case 'badOrder': rows[5].SortOrder=0; break;
    case 'hole': rows[9].JobID=null; break;
    case 'unknown': rows.push({RowType:'OTHER',RowKey:'OTHER:1',SortOrder:13}); break;
    case 'partial': rows[7].GA4MatchStatus='PARTIAL'; break;
    case 'badOptional': rows[7].GA4Sessions='broken'; break;
    case 'onlyRevenue': rows[2].JobID=null; rows[6].Delivered=-1; break;
    case 'onlyClicks': rows[6].Delivered=-1; rows[7].GA4MatchStatus='NO_DATA'; break;
    case 'onlyStage': rows[2].JobID=null; rows[7].GA4MatchStatus='MULTI_JOB'; break;
    case 'short': rows[rows.length-4].JobID=null; break;
  }
  return rows;
}

export function checkInsights(verbose=false) {
  const {env}=simulate('overview');
  let valid=0;
  for(const [mode,expected] of Object.entries(cases)) {
    const count = mode==='empty'?0:mode==='short'?2:5;
    const trace=[], issues=[];
    const adapter = {
      param:()=>'', date:x=>x, timestamp:x=>x,
      issue:(section,reason)=>issues.push(section+' / '+reason),
      read(de,limit,order,pairs) {
        const filters=Object.fromEntries(pairs);
        if(de!=='RPT_UI_EmailInsight')return sample(de,filters,{count});
        trace.push({limit,order,filters});
        if(mode==='offline')throw Error('Simulated lookup failure');
        return prepare(mode,count);
      }
    };
    const r=env.loadHertzReport(adapter,env.CONFIG,'overview',true);
    assert.deepEqual(trace,[{limit:13,order:'SortOrder ASC',filters:{
      RunID:'DEMO',PeriodKey:'MONTH2026',ScopeKey:'M=ALL|A=ALL|K=BAU|S=ALL'
    }}],mode+' / lookup');
    const flags=[r.topCampaignsAvailable,r.stageComparisonAvailable,r.topRevenueAvailable];
    assert.equal(flags.map(Number).join(''),expected,mode+' / '+issues.join(', '));
    const revenueCount=mode==='noRevenue'?0:mode==='short'?1:count;
    assert.deepEqual([r.topCampaigns.length,r.stageTotals.length,r.topRevenue.length],
      [count,2,revenueCount].map((n,i)=>flags[i]?n:0),mode+' / group size');
    assert.equal(r.total.CampaignCount,count,mode+' / totals');
    assert.equal(r.total.Delivered,99);
    assert.equal(issues.length,mode==='offline'?1:flags.filter(v=>!v).length);
    if(verbose && issues.length) console.log(mode+' | '+issues.join(' | '));
    valid+=flags.filter(Boolean).length;
  }
  assert.equal(valid,50);
  console.log('Overview | 24 insight cases, 50 valid groups, all scoped attempts and totals retained');
}
