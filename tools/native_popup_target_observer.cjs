'use strict';
// Browser-level target discovery only, and a post-terminal read of an already
// selected Page. Never auto-attach, intercept, create or navigate a target.
function targetDiscovery(context,metadata){
 const state={...metadata,events:[],dropped:0,errors:[],before:null,after:null,frame:null,terminal:null};
 let session,finished=false;
 const known=new Set();
 const normalize=t=>({targetId:t.targetId,type:t.type,url:t.url,browserContextId:t.browserContextId??null,openerId:t.openerId??null,attached:t.attached});
 const record=(event,p)=>{
  const info=p.targetInfo;
  if(info?.type==='page')known.add(info.targetId);
  const targetId=info?.targetId??p.targetId;
  if(!known.has(targetId))return;
  if(state.events.length>=96){state.dropped++;return;}
  state.events.push({at:Date.now(),event,targetId,...(info?{info:normalize(info)}:{status:p.status??null,errorCode:p.errorCode??null})});
 };
 const bounded=async(label,fn)=>{
  let timer;
  try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' diagnostic timeout')),1500);})]);}
  catch(error){state.errors.push({label,message:String(error.message||error)});return null;}
  finally{clearTimeout(timer);}
 };
 const targets=async label=>{
  const response=await bounded(label,()=>session.send('Target.getTargets'));
  if(!response)return null;
  const pages=response.targetInfos.filter(t=>t.type==='page').map(normalize);
  for(const t of pages)known.add(t.targetId);
  return pages;
 };
 return {
  async start(){
   session=await bounded('new browser CDP session',()=>context.browser().newBrowserCDPSession());
   if(!session)return;
   for(const event of ['Target.targetCreated','Target.targetInfoChanged','Target.targetDestroyed','Target.targetCrashed'])
    session.on(event,p=>record(event,p));
   await bounded('target discovery',()=>session.send('Target.setDiscoverTargets',{discover:true}));
   state.before=await targets('before targets');
  },
  click(){state.clickAt=Date.now();},
  async terminal(result,page,trace){
   if(finished)return;
   finished=true;state.terminal={result,at:Date.now(),playwright:trace.selectedPopup};
   if(session)state.after=await targets('terminal targets');
   // The original navigation assertion has already passed or failed. A read
   // after that boundary may reveal a browser frame, but can never rescue it.
   if(page){
    const child=await bounded('post-terminal selected child session',()=>context.newCDPSession(page));
    if(child){
     const selected=await bounded('selected child target identity',()=>child.send('Target.getTargetInfo'));
     const tree=await bounded('selected child actual frame',()=>child.send('Page.getFrameTree'));
     if(selected&&tree?.frameTree?.frame){
      const f=tree.frameTree.frame;
      state.frame={targetId:selected.targetInfo.targetId,frameId:f.id,loaderId:f.loaderId,url:f.url+(f.urlFragment||''),unreachableUrl:f.unreachableUrl??null,observedAt:Date.now()};
     }
     await bounded('selected child detach',()=>child.detach());
    }
   }
   if(session)await bounded('browser discovery detach',()=>session.detach());
   const opener=state.before?.filter(t=>t.url===metadata.origin)||[];
   const children=state.after?.filter(t=>!state.before?.some(old=>old.targetId===t.targetId)&&opener.length===1&&
    (t.openerId===opener[0].targetId||(opener[0].browserContextId!==null&&t.browserContextId===opener[0].browserContextId)))||[];
   state.newChildTargets=children;
   state.frameMatchedTarget=!!state.frame&&children.some(t=>t.targetId===state.frame.targetId);
   state.browserTargetURLOnly=children.some(t=>t.url===metadata.expected);
   state.browserFrameExact=state.frameMatchedTarget&&state.frame.url===metadata.expected&&!state.frame.unreachableUrl;
   state.complete=opener.length===1&&state.before!==null&&state.after!==null&&state.dropped===0&&state.errors.length===0&&Number.isFinite(state.clickAt)&&
    (result!=='PASS'||(state.browserFrameExact&&['announcement','exactMainFrame','exactLoad'].some(k=>trace.selectedPopup?.child?.[k]?.url===metadata.expected)));
   console.log('GUIDE_POPUP_TARGET_DISCOVERY '+JSON.stringify(state));
  }
 };
}
module.exports={targetDiscovery};
