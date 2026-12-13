// Synthetic rows for the actual inline reader. No SFMC calls, real addresses or identifiers.
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {config, output} from '../scripts/build-pages.mjs';

export const source = id => readFileSync(join(output, 'reporting-dashboard-'+config.views[id].file),'utf8');
export const server = page => page.split('<script runat="server">')[1].split('</script>')[0];
export const client = page => page.split('<script>')[1].split('</script>')[0];

export function send(i) {
  const variants = [
    {}, {GA4MatchStatus:'PARTIAL', GA4PurchaseRevenue:'-14.35', GA4KeyEvents:'3.128911'},
    {GA4MatchStatus:'NO_DATA'}, {GA4MatchStatus:'MULTI_JOB'}, {GA4MatchStatus:'X'},
    {GA4Transactions:0, GA4Sessions:0, GA4PurchaseRevenue:0, GA4KeyEvents:0},
    {GA4PurchaseRevenue:'bad', GA4EngagedSessions:-1}, {GA4Sessions:'bad', GA4Transactions:null},
    {GA4Transactions:3, GA4PurchaseRevenue:0, GA4Views:null}, {GA4Transactions:2, GA4PurchaseRevenue:2.01},
    {GA4MatchStatus:'PARTIAL', GA4Transactions:1, GA4PurchaseRevenue:null, GA4KeyEvents:0.003},
    {GA4Transactions:'3.4', GA4Views:'five'}, {GA4MatchStatus:'MULTI_JOB', EmailName:'=1+2'},
    {EmailName:'réservations, "décembre"\nnext line', GA4PurchaseRevenue:-431.67}
  ];
  return {
    JobID:10000+i, RowNumber:i+1, EmailName:'Sample '+i, SendDate:'2026-12-01',
    MarketCode:'FR', AudienceType:'MEMBER', SendStage:'PNT',
    Sends:100, Delivered:99, Bounces:1, UniqueOpens:40, UniqueClicks:6, Unsubscribes:0, Complaints:0,
    GA4MatchStatus:'MATCHED', GA4Sessions:350, GA4EngagedSessions:245, GA4Views:826, GA4Transactions:3,
    GA4PurchaseRevenue:1250.59, GA4EcommercePurchases:4, GA4KeyEvents:3.5, ...variants[i%variants.length]
  };
}

const period = type => ({
  PeriodKey:type+'2026', PeriodType:type, CoverageStatus:'COMPLETE',
  PeriodStart:({MONTH:'2026-12-01',QUARTER:'2026-10-01',YTD:'2026-01-01'})[type],
  DataThrough:'2026-12-11', PeriodEndExclusive:'2026-12-12', ClosingSnapshotDate:'2026-12-12'
});

function engagement(market, audience, date) {
  const row = {
    MarketCode:market, AudienceType:audience, ScopeKey:'M='+market+'|A='+audience, DefinitionVersion:'1.0',
    RowType:date?'DAY':'TOTAL', RowKey:date?'DAY:'+date:'TOTAL', SnapshotDate:date||'2026-12-12'
  };
  const factor = (market==='ALL'?10:1)*(audience==='ALL'?2:1);
  for(let i=0;i<32;i++) {
    const field = 'S'+Math.floor(i/16)+'M'+String(i%16).padStart(2,'0');
    row[field]=factor*(1+i);
  }
  return row;
}

export function insights(count=5) {
  const rows=[];
  for(let i=1;i<=Math.min(count,5);i++) rows.push({...send(0),JobID:i,RowKey:'TOP:'+i,RowType:'TOP_SEND',SortOrder:i});
  for(const [i,stage] of ['PNT','RM'].entries()) {
    rows.push({...send(0),RowKey:'STAGE:'+stage,SendStage:stage,RowType:'STAGE',SortOrder:6+i});
  }
  for(let i=1;i<=5;i++) {
    rows.push({...send(0),JobID:i<=count?i:null,RowKey:'REVENUE:'+i,RowType:'TOP_GA4',SortOrder:7+i});
  }
  return rows;
}

export function sample(de, filters, opts) {
  const {count=26, fault='', query={}}=opts;
  const first = (Number(filters.PageNumber || 1)-1)*25;
  const page = fn => Array.from({length:Math.max(0,Math.min(25,count-first))},(_,i)=>fn(first+i));
  switch(de) {
    case 'RPT_UI_Run':
      return fault==='noRun'?[]:[{RunID:'DEMO',CompletedAt:'2026-12-12 03:00:00',DefinitionVersion:'ui_v2'}];
    case 'RPT_UI_Period': {
      if(filters.PeriodKey) return [period(query.period||'MONTH')];
      const rows = ['MONTH','QUARTER','YTD'].map(period);
      return fault==='period'?rows.slice(1):rows;
    }
    case 'RPT_UI_EmailPeriod':
      if(filters.RowKey==='TOTAL') return [{...send(0),CampaignCount:count,CampaignPageCount:Math.ceil(count/25)}];
      return [1,3,4].map(i=>({...send(0),UniqueClicks:i===3?0:i,
        BucketDate:'2026-'+(filters.RowType==='DAY'?'12-0'+i:'0'+i+'-01')}));
    case 'RPT_UI_EmailInsight': {
      if(fault==='offline') throw Error('SIMULATED');
      const rows=insights(count);
      if(fault==='revenue')rows.at(-1).SortOrder=1;
      return rows;
    }
    case 'RPT_UI_Campaign':
      return fault==='missing'?page(send).slice(1):page(send);
    case 'RPT_GA4_CampaignRankings': {
      if(fault==='rankings')throw Error('SIMULATED');
      if(filters.SnapshotKey.startsWith('D|'))return [{EUJson:'[[0,"12.34",1]]', AllJson:''}];
      const ranking=JSON.stringify([{name:'Example',revenue:'12.34',transactions:1,detailKeys:['D|'+'x'.repeat(32)+'|0']}]);
      return [{EUJson:ranking,AllJson:ranking}];
    }
    case 'RPT_UI_AudiencePeriod': {
      let n=70;
      if(filters.ScopeKey.includes('A=MEMBER'))n=45;
      if(filters.ScopeKey.includes('A=NON_MEMBER'))n=fault==='split'?20:25;
      const row={RowKey:'TOTAL',StoredCount:100,MemberCount:60,NonMemberCount:40,MarketableCount:n,SnapshotDate:'2026-12-12'};
      if(filters.RowType==='MONTH')return ['2026-10-01','2026-12-12'].map(SnapshotDate=>({...row,SnapshotDate}));
      if(filters.RowType==='MARKET')return [{...row,MarketCode:'FR'}];
      if(filters.RowType==='TIER')return [{...row,MembershipTierCode:'RG'}];
      return [row];
    }
    case 'RPT_UI_AcquisitionPeriod':
      if(filters.RowKey==='TOTAL')return [{SourceCount:count, SubscriberCount:count*2}];
      return page(i=>({RowNumber:i+1,SourceSystem:'DEMO',SourceCode:'Source '+i,SubscriberCount:2}));
    case 'RPT_UI_EngagementPeriod': {
      if(fault==='noSnapshot')return [];
      if(filters.RowType==='DAY') {
        return ['2026-12-01','2026-12-12'].map(d=>engagement(query.market||'ALL',query.audience||'ALL',d));
      }
      const rows=config.engagementMarkets.flatMap(m=>['ALL','MEMBER','NON_MEMBER'].map(a=>engagement(m,a)));
      if(fault==='rollup')rows[0].S0M00++;
      return rows;
    }
    default: throw Error('Unexpected fixture '+de);
  }
}

// Simulate only the native methods used by the page. Log attempted reads before failures.
export function simulate(id, opts={}, html=source(id)) {
  const vars={}, calls=[], headers={};
  const dummy='a'.repeat(64);
  const platform={
    Load(){},
    Request:{
      GetRequestHeader:()=>opts.header??dummy,
      GetQueryStringParameter:key=>opts.query?.[key]??''
    },
    Response:{SetResponseHeader:(key,value)=>headers[key]=value},
    Variable:{SetValue:(key,value)=>vars[key]=value, GetValue:key=>vars[key]},
    Function:{
      Stringify:JSON.stringify, ParseJSON:JSON.parse,
      TreatAsContent:expr=>vars[expr.includes('RunCompletedAt')?'@hertzRunCompletedAt':'@hertzDateValue'],
      LookupOrderedRows(de,limit,order,names,values) {
        const filters=Object.fromEntries(Array.from(names,(name,i)=>[name,values[i]]));
        calls.push({de,limit,order,filters});
        return sample(de,filters,opts);
      }
    }
  };
  const env={Platform:platform};
  const script=server(html).replace('REPLACE_WITH_PRIVATE_GATEWAY_KEY',dummy);
  runInNewContext(script,env,{timeout:1800,filename:id+'.ssjs'});
  const json=vars['@hertzReportJSON'];
  return {env,calls,headers,json,payload:JSON.parse(json),authorised:vars['@hertzReportingAuthorised']};
}
