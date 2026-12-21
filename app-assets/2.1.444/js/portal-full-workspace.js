import {createContentWorkflowUI} from './content-workflow-ui.js';
import {localizedText} from './locales/translate.js';
import {workspaceRuleText} from './portal-workspace-rules.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createPortalFullWorkspace({root,api,getLanguage,getAccounts,onAudit}){
 let id='',active=false,controller=null,epoch=0,advice=null;
 const state={get boot(){return {accounts:getAccounts().filter(a=>a.id===id)};},get tab(){return active?'operations':'';}};
 async function request(path,options={}){
  const target=id,token=epoch,signal=controller?.signal;
  const mapped=path.replace('/api/content-workflow','/api/portal/content-workflow').replace('/api/ai-audit/media','/api/portal/ai-audit/media');
  const url=new URL(mapped,location.origin);url.searchParams.set('account',target);
  let body=options.body;
  if(typeof body==='string'){const parsed=JSON.parse(body);parsed.accountId=target;body=JSON.stringify(parsed);}
  const result=await api(url.pathname+url.search,{...options,body,signal});
  if(!active||id!==target||token!==epoch)throw new DOMException('Account changed','AbortError');
  return result;
 }
 const ui=createContentWorkflowUI({api:request,S:state,getLanguage,t:s=>localizedText(s,getLanguage()),customer:true,rootElement:()=>root.querySelector('.content-workflow'),onAudit});
 function render(){
  if(!active)return;
  const a=advice?.accounts?.find(a=>a.accountId===id),rule=v=>workspaceRuleText(v,getLanguage());
  root.innerHTML=`${a?.actions?.length?`<div class="insight-grid">${a.actions.map(action=>`<article class="card"><h3>${esc(rule(action.title))}</h3><p>${esc(rule(action.judgment))}</p><p>${esc(rule(action.action))}</p><ul>${(action.evidence||[]).map(e=>`<li>${esc(rule(e))}</li>`).join('')}</ul></article>`).join('')}</div>`:''}${ui.workflowView()}`;
  ui.bindWorkflow(render);
 }
 async function open(accountId,{force=false}={}){
  if(!accountId){clear();return;}
  if(id!==accountId){cancel();ui.reset();id=accountId;advice=null;}
  active=true;controller||=new AbortController();render();
  const token=epoch;
  await Promise.allSettled([ui.loadWorkflow(render,{force}),api('/api/portal/workspace?account='+encodeURIComponent(id),{signal:controller.signal}).then(value=>{if(active&&token===epoch){advice=value;render();}})]);
 }
 function cancel(){active=false;epoch++;controller?.abort();controller=null;ui.pause();}
 function clear(){cancel();id='';advice=null;ui.reset();root.replaceChildren();}
 return {open,render,cancel,clear};
}
