// Plain Cloudflare Worker. Protect this Worker with Access for All traffic.
// Required Secret: REPORT_ORIGIN_KEY (64 lowercase hexadecimal characters).
// The SFMC URLs are fixed here. No visitor-supplied destination is accepted.
const ROUTES = {
  '/': {view:'overview', url:'https://pub.emails.hertz.com/reporting-dashboard-index'},
  '/campaigns': {view:'campaigns', url:'https://pub.emails.hertz.com/reporting-dashboard-campaigns'},
  '/database': {view:'database', url:'https://pub.emails.hertz.com/reporting-dashboard-database'},
  '/audience-health': {view:'audience-health', url:'https://pub.emails.hertz.com/reporting-dashboard-audience-health'}
};
const FILTERS = {
  period:['MONTH','QUARTER','YTD'],
  market:['ALL','BE','CZ','DE','ES','FR','GB','IT','LU','NL','NO','SE','SK'],
  audience:['ALL','MEMBER','NON_MEMBER'],
  stage:['ALL','PNT','RM'],
  tier:['ALL','RG','FG','PC','PL','NM','UNKNOWN']
};
function reply(body,status,html=false) {
  return new Response(body,{status,headers:{
    'Content-Type':html?'text/html; charset=utf-8':'text/plain; charset=utf-8',
    'Cache-Control':'no-store, private, max-age=0',
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'X-Frame-Options':'DENY',
    'Content-Security-Policy':"frame-ancestors 'none'"
  }});
}
export default {
  async fetch(request,env,ctx) {
    if(!ctx?.access)return reply('Access required',403);
    try {
      const identity=await ctx.access.getIdentity();
      if(!identity?.email)return reply('Access required',403);
    } catch {return reply('Access required',403);}
    if(request.method!=='GET')return reply('Method not allowed',405);
    const requested=new URL(request.url);
    if(!Object.prototype.hasOwnProperty.call(ROUTES,requested.pathname))return reply('Not found',404);
    const route=ROUTES[requested.pathname];
    if(requested.search.length>1024)return reply('Invalid filters',400);
    const filters=new URLSearchParams();
    for(const [name,value] of requested.searchParams) {
      if(filters.has(name))return reply('Invalid filters',400);
      if(name==='page') {
        if(!/^[1-9][0-9]{0,6}$/.test(value))return reply('Invalid filters',400);
      } else if(!Object.prototype.hasOwnProperty.call(FILTERS,name)||!FILTERS[name].includes(value)) {
        return reply('Invalid filters',400);
      }
      if(name==='stage'&&!['overview','campaigns'].includes(route.view))return reply('Invalid filters',400);
      if(name==='tier'&&route.view!=='database')return reply('Invalid filters',400);
      filters.set(name,value);
    }
    if(!/^[0-9a-f]{64}$/.test(env.REPORT_ORIGIN_KEY||''))return reply('Gateway configuration required',503);
    const target=new URL(route.url);
    target.search=filters.toString();
    try {
      // Fresh headers: never forward visitor cookies, Access tokens or credentials.
      const upstream=await fetch(target.href,{
        method:'GET',redirect:'manual',
        headers:{'X-Jarrang-Report-Key':env.REPORT_ORIGIN_KEY,'Cache-Control':'no-store','Accept':'text/html'},
        cf:{cacheTtl:0,cacheEverything:false}
      });
      if(upstream.status!==200)return reply('Reporting unavailable',502);
      const body=await upstream.text();
      const match=body.match(/<script type="application\/json" id="report-data">([\s\S]*?)<\/script>/);
      if(!match)return reply('Reporting unavailable',502);
      const payload=JSON.parse(match[1]);
      if(payload.gatewayAuthorised!==true||
          !(payload.ok===true&&payload.page===route.view||
            payload.ok===false&&['NO_READY_RUN','CONFIGURATION_REQUIRED','REPORT_UNAVAILABLE'].includes(payload.error))) {
        return reply('Reporting unavailable',502);
      }
      return reply(body,200,true);
    } catch {return reply('Reporting unavailable',502);}
  }
};
