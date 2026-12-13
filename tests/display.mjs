// Small, offline DOM substitute. Exercise the actual inline script without a test server.
// This checks values, handlers and downloads. It cannot verify browser layout.
import {runInNewContext} from 'node:vm';
import {client, source, simulate} from './fixtures.mjs';

export function display(id, options={}, html=source(id), data=simulate(id,options,html).payload) {
  const ids = new Map(), downloads=[], requests=[], blobs=new Map(), windowEvents={};
  const element = name => ({
    name, hidden:false, textContent:'', innerHTML:'', value:'', style:{}, events:{}, dataset:{},
    classList:{remove(){},add(){},toggle(){}}, clientWidth:options.width||720,
    querySelectorAll:()=>[], querySelector:()=>null,
    addEventListener(type,handler){ this.events[type]=handler; },
    setAttribute(key,value){this[key]=value;},removeAttribute(key){delete this[key];},
    click(){ downloads.push({file:this.download, blob:blobs.get(this.href)}); },
    closest(){return this;},focus(){},remove(){},showModal(){this.open=true;},close(){this.open=false;}
  });
  for(const [tag,key] of html.matchAll(/<[^<>]*\sid="([^"]+)"[^<>]*>/g)) {
    const obj=element(key);
    obj.hidden=/\shidden\b/.test(tag);
    ids.set(key,obj);
  }
  const el = name=>ids.get(name)||null;
  el('report-data').textContent=JSON.stringify(data);
  const links=Array.from(html.matchAll(/data-page-link="([^"]+)"/g),m=>({...element('nav'),dataset:{pageLink:m[1]}}));
  const location={href:'https://sample.invalid/'+id, hash:options.hash||'',assign(url){this.href=url;}};
  class SampleURL extends URL {
    static createObjectURL(blob){const key='blob:'+blobs.size;blobs.set(key,blob);return key;}
    static revokeObjectURL(key){blobs.delete(key);}
  }
  const sandbox={
    URL:SampleURL, URLSearchParams, location, Blob, AbortController,
    setTimeout:()=>0,clearTimeout(){},
    document:{
      getElementById:el,querySelector:()=>element('query'),
      querySelectorAll:key=>key==='[data-page-link]'?links:[],
      body:{append(){}},createElement:element
    },
    window:{addEventListener:(k,fn)=>windowEvents[k]=fn},sessionStorage:{getItem(){},setItem(){}},
    DOMParser:class {
      parseFromString(text){return {querySelector:()=>({textContent:text})};}
    },
    fetch:async(url,settings)=>{
      const query=Object.fromEntries(new URL(url).searchParams);
      requests.push({query,settings});
      const result=simulate(id,{...options,query},html).payload;
      const rows=result.campaigns||result.sources;
      switch(options.exportFault) {
        case 'run':result.run.RunID='NEXT';break;
        case 'filter':result.filters.market='OTHER';break;
        case 'duplicate':Object.assign(rows[0],(data.campaigns||data.sources)[0]);break;
        case 'missing':rows.pop();break;
        case 'total':rows[0].SubscriberCount++;break;
        case 'offline':throw new Error('Offline');
      }
      return {ok:true,redirected:false,text:async()=>JSON.stringify(result)};
    }
  };
  runInNewContext(client(html), sandbox,{filename:id+'.browser.js',timeout:3000});
  return {sandbox,data,el,ids,links,location,windowEvents,downloads,requests};
}
