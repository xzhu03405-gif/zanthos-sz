import {api} from './api.js';
import {S} from './state.js';
import {esc,toast} from './util.js';
import {loadAll,loadPlatform} from './data.js';
import {getLanguage} from './ui-preferences.js';
import {confirmAction} from './confirmation.js';
import {createPortalAudit} from './portal-audit.js';
import {isCustomerWorkspace,workspaceGeneration} from './customer-workspace.js';

export const UNION_OPERATION_TABS=Object.freeze([
  {key:'local-audit',label:'本人材料审核'},
]);
export const isUnionOperationTab=key=>UNION_OPERATION_TABS.some(tab=>tab.key===key);

let activeView='',operationsAccountId='',auditDraft=null;
let operationsRoot=null,auditHost=null,auditController=null;

const ownAccounts=()=> (S.boot?.accounts||[]).filter(account=>account.role!=='benchmark');
const selected=(value,accounts)=>accounts.some(account=>account.id===value)?value:(accounts[0]?.id||'');

function portalRequest(path,options={}){
  const body=options.body&&typeof options.body!=='string'&&!(options.body instanceof Blob)?JSON.stringify(options.body):options.body;
  return api(path,{...options,...(body!==undefined?{body}:{})});
}
function stopOperations(){auditController?.pause();operationsRoot=null;}

export function prepareUnionView(next){
  if(next===activeView)return;
  const previousBase=activeView.split(':')[0];
  if(previousBase==='operations')stopOperations();
  activeView=next;
}

export function unionOperationsView(){
  const accounts=ownAccounts();operationsAccountId=selected(operationsAccountId,accounts);
  const options=accounts.map(account=>`<option value="${esc(account.id)}" ${account.id===operationsAccountId?'selected':''}>${esc(account.name||account.uid||account.id)} · ${esc(account.platform)}</option>`).join('');
  const selector=accounts.length?`<section class="section customer-union-selector"><label>当前账号<select id="unionOperationsAccount" data-customer-account>${options}</select></label></section>`:'';
  return `<section class="customer-union-operation" data-union-module="local-audit"><p class="hint">本人材料按当前用户、市场、账号和登录会话隔离；原 AI 审核、工作流与模型配置保持原样。</p>${selector}<div id="unionLocalAudit" class="customer-union-tools" data-union-local-audit></div></section>`;
}

export function bindUnionOperations(render){
  const selectBox=document.getElementById('unionOperationsAccount');
  selectBox?.addEventListener('change',()=>{operationsAccountId=selectBox.value;auditDraft=null;stopOperations();render();});
  const accounts=ownAccounts();operationsAccountId=selected(operationsAccountId,accounts);const account=accounts.find(item=>item.id===operationsAccountId);
  const placeholder=document.querySelector('[data-union-local-audit]');
  if(!placeholder||!account)return stopOperations();
  if(placeholder===operationsRoot)return;
  stopOperations();
  if(!auditHost){auditHost=document.createElement('div');auditHost.id='unionLocalAudit';auditHost.className='customer-union-tools';auditHost.dataset.unionLocalAudit='';auditController=createPortalAudit({root:auditHost,api,getLanguage});}
  if(placeholder!==auditHost)placeholder.replaceWith(auditHost);operationsRoot=auditHost;
  const draft=auditDraft;auditDraft=null;
  void auditController.setSession({userId:S.workspace.userId,sessionId:S.workspace.sessionId,market:S.workspace.market})
    .then(()=>auditController?.open(account.id,{...(draft!==null?{draftText:draft}:{})}))
    .catch(error=>{if(auditHost.isConnected)auditHost.innerHTML=`<section class="section"><p role="alert">${esc(error.message)}</p></section>`;});
}

if(typeof window!=='undefined'){
  window.addEventListener('pagehide',()=>{stopOperations();});
  window.addEventListener('zanthos-session-expired',()=>{stopOperations();});
}
