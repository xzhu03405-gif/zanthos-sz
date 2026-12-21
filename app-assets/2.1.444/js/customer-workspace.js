import {S} from './state.js';
import {isDeviceWorkspace} from './device-client.js';
import {createPortalAudit} from './portal-audit.js';
import {getLanguage} from './ui-preferences.js';
import {applyCustomerShellControls} from './customer-shell-controls.js';
import * as runtimeRecovery from './runtime-recovery.js';

const messages={
 admin:['仅管理员可执行','僅管理員可執行','Only an administrator can perform this action.','Chỉ quản trị viên được thực hiện thao tác này.'],
 pending:['此功能尚未接入客户权限接口，当前操作未执行。','此功能尚未接入客戶權限介面，目前操作未執行。','This feature is not connected to customer permissions yet. No action was performed.','Tính năng này chưa kết nối quyền khách hàng. Chưa thực hiện thao tác.'],
 cleanup:['本地草稿尚未清理完成，请重试。','本機草稿尚未清理完成，請重試。','Local drafts could not be cleared. Please retry.','Chưa xóa được bản nháp tại máy. Vui lòng thử lại.'],
 expired:['登录已失效，请重新登录。','登入已失效，請重新登入。','Your session expired. Please sign in again.','Phiên đã hết hạn. Vui lòng đăng nhập lại.'],
 load:['客户工作区未能读取，请重试。','客戶工作區未能讀取，請重試。','The customer workspace could not be loaded. Please retry.','Không tải được không gian khách hàng. Vui lòng thử lại.'],
 retry:['重试','重試','Retry','Thử lại'],
 readOnly:['本人数据','本人資料','Your data','Dữ liệu của bạn'],
};
export const workspaceText=key=>messages[key]?.[['zh','zh-TW','en','vi'].indexOf(getLanguage())]||messages[key]?.[0]||key;
export const isWorkspacePendingMessage=value=>typeof value==='string'&&value.split(' · ').every(part=>messages.pending.includes(part.trim()));
export const isCustomerWorkspace=()=>S.workspace.role==='user';
export const isSignedInWorkspace=()=>['admin','user'].includes(S.workspace.role)&&!!S.workspace.userId&&!!S.workspace.sessionId;
export const customerWorkspaceExpired=()=>S.workspace.expired===true;
let sessionRequest,epoch=0,janitor,cleanupRequest,boundary=Promise.resolve(),mounted=false,acceptedRevocation='';
const revocationKey='zanthos-portal-audit-revocation-v2';
const durableRevocation=()=>localStorage.getItem(revocationKey)||'';
const replayed=new WeakSet();
export function workspaceGeneration(){if(isSignedInWorkspace())checkRevocation();return epoch;}
export const workspaceMarket=()=>S.workspace.market;
function requestedMarket(){try{return(new URL(location.href).searchParams.get('market')||localStorage.getItem('zanthos-market'))==='vn'?'vn':'global';}catch{return'global';}}
function drafts(){return janitor??=createPortalAudit({root:document.createElement('div'),getLanguage,api:()=>Promise.reject(Error('Draft lifecycle only'))});}
function resetView({notify=true}={}){
 S.boot=null;S.histMap={};S.creds={};S.groupId=null;S.editingId=null;S.operations=null;S.creatorDashboard=null;
 document.getElementById('view')?.replaceChildren();
 for(const input of document.querySelectorAll('#accountModal input,#accountModal textarea,#groupModal input,#groupModal textarea')){input.value='';input.defaultValue='';if('checked'in input){input.checked=false;input.defaultChecked=false;}}
 for(const id of ['f_groupId','groupAccounts','groupError','settingsBody','qrStatus','qrAccountChoices'])document.getElementById(id)?.replaceChildren();
 const qr=document.getElementById('qrImage');if(qr){qr.removeAttribute('src');qr.removeAttribute('alt');}
 for(const modal of document.querySelectorAll('.modal.open'))modal.classList.remove('open');
 for(const dialog of document.querySelectorAll('dialog[open]'))if(dialog.id!=='runtimeRecovery')dialog.close();
 window.dispatchEvent(new Event('zanthos-content-draft-cleared'));
 if(notify)window.dispatchEvent(new Event('zanthos-session-expired'));
}
function revokedError(){return Object.assign(Error(workspaceText('expired')),{name:'AbortError',code:'WORKSPACE_CHANGED',status:401});}
function revokeFromOtherTab(){
 if(!isSignedInWorkspace()||S.workspace.expired)return;
 S.workspace.expired=true;epoch++;resetView({notify:false});
 // The durable marker is authoritative even before the storage event runs.
 // Do not broadcast this observation back to the originating tab.
 cleanupRequest=Promise.resolve(drafts().revokeLocal()).then(()=>notice(workspaceText('expired'),{retry:()=>location.reload(),retryLabel:workspaceText('expired')})).catch(()=>notice(workspaceText('cleanup')));
 boundary=cleanupRequest;
}
function checkRevocation(){
 let changed=true;try{changed=durableRevocation()!==acceptedRevocation;}catch{}
 if(changed)revokeFromOtherTab();
 if(changed||customerWorkspaceExpired())throw revokedError();
}
function notice(text,{retry,retryLabel}={}){
 const host=document.getElementById('customerWorkspaceNotice')||document.createElement('p');
 host.id='customerWorkspaceNotice';host.className='hint';host.setAttribute('role','status');host.replaceChildren(document.createTextNode(text));
 host.dataset.customerMessage=Object.keys(messages).find(key=>messages[key].includes(text))||'';host.setAttribute('translate','no');
 if(retry){const button=document.createElement('button');button.type='button';button.className='mini-btn';button.textContent=retryLabel||workspaceText('cleanup');button.onclick=retry;host.append(' ',button);}
 if(!host.isConnected)(document.getElementById('app')||document.body).prepend(host);
}
function startupFailure(cause,status){
 const error=Object.assign(Error(workspaceText('load')),{code:'WORKSPACE_STARTUP_FAILED',cause});
 if(Number.isFinite(status))error.status=status;
 return error;
}
export function showWorkspaceStartupFailure(error){
 if(error?.status===401&&customerWorkspaceExpired())return;
 runtimeRecovery.markRuntimeReady();
 notice(error?.message||workspaceText('load'),{retry:()=>location.reload(),retryLabel:workspaceText('retry')});
}
export async function initializeCustomerWorkspace(){
 if(sessionRequest)return sessionRequest;
 sessionRequest=(async()=>{
  // Existing host-approved device workstations keep their token transport. They
  // are not customer sessions and have no /client/workspace/session endpoint.
  if(isDeviceWorkspace){S.workspace={role:'device',userId:null,sessionId:null,market:'global',expired:false};return S.workspace;}
  const initialRevocation=durableRevocation();
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  let response,data;
  try{
   try{response=await fetch('/api/session',{cache:'no-store',signal:controller.signal});}
   catch(cause){throw startupFailure(cause);}
   if(response.ok){try{data=await response.json();}catch{data=null;}}
  }finally{clearTimeout(timer);}
  if(durableRevocation()!==initialRevocation){S.workspace={role:'user',userId:null,sessionId:null,market:requestedMarket(),expired:false};revokeFromOtherTab();throw revokedError();}
  if(response.status===401){
   S.workspace={role:'user',userId:null,sessionId:null,market:requestedMarket(),expired:true};
   await expireCustomerWorkspace();throw Object.assign(Error(workspaceText('expired')),{status:401});
  }
  if(!response.ok)throw startupFailure(null,response.status);
  if(!['admin','user'].includes(data?.user?.role))throw startupFailure();
  const user=data.user;
  if(user.role==='user'&&(!user.userId||!user.sessionId))throw Object.assign(startupFailure(),{code:'SESSION_IDENTITY_REQUIRED'});
  S.workspace={role:user.role,userId:user.userId||null,sessionId:user.sessionId||null,market:requestedMarket(),expired:false};
  applyCustomerWorkspaceControls();
   if(isSignedInWorkspace()){
   const ready=drafts().setSession({userId:user.userId,sessionId:user.sessionId,market:S.workspace.market});acceptedRevocation=durableRevocation();await ready;checkRevocation();
   mountCustomerBoundaries();
  }else if(localStorage.getItem('zanthos-portal-audit-session-v2'))await drafts().clear();
  return S.workspace;
 })().catch(error=>{sessionRequest=null;throw error;});
 return sessionRequest;
}
export async function acceptCustomerBootstrap(boot){
 if(!isSignedInWorkspace())return;
 checkRevocation();
 const viewer=boot?.viewer;
 const requiresScopedViewer=isCustomerWorkspace();
 const viewerChanged=viewer&&(viewer.id!==S.workspace.userId||viewer.sessionId!==S.workspace.sessionId||viewer.role!==S.workspace.role);
 if(requiresScopedViewer&&(!viewer||viewerChanged)||viewerChanged){
  await expireCustomerWorkspace();throw Object.assign(Error(workspaceText('expired')),{status:401,code:'WORKSPACE_IDENTITY_CHANGED'});
 }
 const market=boot.market?.key||S.workspace.market;
 await drafts().setSession({userId:S.workspace.userId,sessionId:S.workspace.sessionId,market});
 checkRevocation();
 localStorage.setItem('zanthos-market',market);
}
export function customerRequestPath(path,method='GET'){
 if(S.workspace.expired)throw Object.assign(Error(workspaceText('expired')),{status:401});
 const url=new URL(path,location.origin);
 if(url.origin!==location.origin)throw Object.assign(Error(workspaceText('pending')),{status:403,code:'CUSTOMER_WORKSPACE_NOT_INTEGRATED'});
 // Every signed-in role calls the same canonical route. The server projects the
 // same schema to global or owner/market/account scope and rejects forbidden
 // actions. B-only /api/portal capabilities remain explicit, additive routes.
 return path;
}
export async function waitCustomerBoundary(){await boundary;}
export function assertWorkspaceGeneration(value){if(isSignedInWorkspace())checkRevocation();if(value!==epoch||customerWorkspaceExpired())throw Object.assign(Error(workspaceText('expired')),{name:'AbortError',code:'WORKSPACE_CHANGED',status:customerWorkspaceExpired()?401:409});}
export async function clearCustomerBoundary(){
 if(!isSignedInWorkspace())return;
 checkRevocation();epoch++;boundary=boundary.catch(()=>{}).then(()=>{const cleared=drafts().clear();acceptedRevocation=durableRevocation();return cleared;});await boundary;window.dispatchEvent(new Event('zanthos-content-draft-cleared'));checkRevocation();
 await drafts().setSession({userId:S.workspace.userId,sessionId:S.workspace.sessionId,market:S.workspace.market});
 checkRevocation();
}
export async function expireCustomerWorkspace(){
 if(cleanupRequest)return cleanupRequest;
 (runtimeRecovery.stopRuntimeForSession||runtimeRecovery.markRuntimeReady)();
 S.workspace.expired=true;epoch++;resetView();
 notice(workspaceText('expired'));
 cleanupRequest=Promise.resolve().then(()=>drafts().clear()).then(()=>{
  const next='/index.html'+(S.workspace.market==='vn'?'?market=vn':'');
  location.replace('/session?next='+encodeURIComponent(next));return true;
 }).catch(()=>{notice(workspaceText('cleanup'),{retry:()=>{cleanupRequest=null;void expireCustomerWorkspace();}});return false;});
 return cleanupRequest;
}
export function applyCustomerWorkspaceControls(root=document){
 document.documentElement.dataset.workspaceRole=S.workspace.role||'';
 applyCustomerShellControls(root);
}
function mountCustomerBoundaries(){
 if(mounted)return;mounted=true;
 document.addEventListener('submit',async event=>{
  const form=event.target;if(!(form instanceof HTMLFormElement)||!/^\/session\/logout(?:\?|$)/.test(form.getAttribute('action')||''))return;
  event.preventDefault();event.stopImmediatePropagation();if(cleanupRequest)return;
  S.workspace.expired=true;epoch++;resetView();
  cleanupRequest=drafts().clear().then(()=>HTMLFormElement.prototype.submit.call(form)).catch(()=>{cleanupRequest=null;notice(workspaceText('cleanup'),{retry:()=>form.requestSubmit()});});
 },true);
 document.addEventListener('change',async event=>{
  const target=event.target;if(!target.matches?.('[data-customer-account],[data-customer-market]')||replayed.has(event))return;
  event.stopImmediatePropagation();
  try{await clearCustomerBoundary();if(target.hasAttribute('data-customer-market')){const market=target.value==='vn'?'vn':'global';localStorage.setItem('zanthos-market',market);const url=new URL(location.href);url.searchParams.set('market',market);location.assign(url.href);return;}const repeat=new Event('change',{bubbles:true});replayed.add(repeat);target.dispatchEvent(repeat);}catch{notice(workspaceText('cleanup'));}
 },true);
 window.addEventListener('storage',event=>{if(event.key===revocationKey){if(event.newValue!==acceptedRevocation)revokeFromOtherTab();return;}if(event.key==='zanthos-market'&&event.newValue!==S.workspace.market)void clearCustomerBoundary().then(()=>location.reload()).catch(()=>notice(workspaceText('cleanup')));});
}
