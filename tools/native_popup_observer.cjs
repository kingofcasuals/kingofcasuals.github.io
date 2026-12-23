'use strict';
// Capture diagnostic evidence only. The caller owns actual navigation assertions.
function observeNativePopup(context,opener,expected){
 const target=new URL(expected);target.hash='';
 const trace={critical:[],noise:[],dropped:{critical:0,noise:0}};
 const pages=new WeakMap([[opener,'opener']]),requests=new WeakMap(),children=new WeakMap();
 let sequence=0,nextPage=0,nextRequest=0,firstTarget=null;
 const pageId=p=>{if(!pages.has(p))pages.set(p,'child-'+(++nextPage));return pages.get(p);};
 const child=p=>{
  if(!children.has(p))children.set(p,{announcement:null,firstNonBlank:null,exactMainFrame:null,exactLoad:null});
  return children.get(p);
 };
 const requestState=q=>{
  if(!requests.has(q))requests.set(q,{id:++nextRequest,request:null,response:null,terminal:null});
  return requests.get(q);
 };
 const owner=q=>{
  try{const f=q.frame();return {page:pageId(f.page()),main:!f.parentFrame()};}
  catch{return null;}
 };
 const push=(important,kind,data)=>{
  const key=important?'critical':'noise',rows=trace[key],limit=important?24:8;
  const entry={sequence:++sequence,kind,...data};
  if(rows.length===limit){rows.shift();trace.dropped[key]++;}
  rows.push(entry);return entry;
 };
 const isTarget=q=>q.url()===target.href;
 const request=q=>{
  if(!q.isNavigationRequest())return;
  const state=requestState(q),exact=isTarget(q);
  const entry=push(exact,'request',{id:state.id,method:q.method(),url:q.url(),owner:owner(q)});
  state.request??=entry;
  if(exact&&!firstTarget)firstTarget=state;
 };
 const response=res=>{
  const q=res.request();if(!q.isNavigationRequest())return;
  const state=requestState(q),h=res.headers();
  const entry=push(isTarget(q),'response',{id:state.id,status:res.status(),url:res.url(),
   contentLength:h['content-length']??null,contentEncoding:h['content-encoding']??null,contentType:h['content-type']??null,owner:owner(q)});
  state.response??=entry;
 };
 const end=(kind,q)=>{
  if(!q.isNavigationRequest())return;
  const state=requestState(q);
  const entry=push(isTarget(q),kind,{id:state.id,url:q.url(),failure:q.failure()?.errorText??null,owner:owner(q)});
  state.terminal??=entry;
 };
 const created=p=>{
  const entry=push(p!==opener,'page',{page:pageId(p),url:p.url()});
  if(p!==opener)child(p).announcement??=entry;
 };
 const navigated=f=>{
  if(f.parentFrame())return;
  const p=f.page(),url=f.url(),w=p!==opener?child(p):null;
  const entry=push(!!w&&(url===expected||(!w.firstNonBlank&&url!=='about:blank')),'main-frame',{page:pageId(p),url});
  if(w&&url!=='about:blank')w.firstNonBlank??=entry;
  if(w&&url===expected)w.exactMainFrame??=entry;
 };
 const loaded=p=>{
  const url=p.url(),exact=p!==opener&&url===expected,entry=push(exact,'page-load',{page:pageId(p),url});
  if(exact)child(p).exactLoad??=entry;
 };
 const handlers={request,response,requestfinished:q=>end('requestfinished',q),requestfailed:q=>end('requestfailed',q),page:created,
  framenavigated:navigated,pageload:loaded};
 for(const [event,handler] of Object.entries(handlers))context.on(event,handler);
 return {
  snapshot(p){
   const id=p?pageId(p):null;
   const facts=firstTarget&&[firstTarget.request,firstTarget.response,firstTarget.terminal].filter(Boolean);
   const owners=facts?.map(e=>e.owner).filter(Boolean)||[];
   return {...trace,firstTarget,selectedPopup:{pageId:id,child:p?child(p):null,
    requestOwner:!id||!owners.length?'unobserved':owners.every(o=>o.page===id&&o.main)?'matched':'different-or-mixed'}};
  },
  pageId,
  close(){for(const [event,handler] of Object.entries(handlers))context.off(event,handler);}
 };
}
module.exports={observeNativePopup};
