import {isDeviceWorkspace,savedDevice} from './device-client.js';
import {S} from './state.js';
const platforms=['通用','B站','抖音','小红书','快手','公众号','YouTube','TikTok'];
const prefix='zanthos-content-draft-v1:';
const customerIdentity=()=>{
 if(!['admin','user'].includes(S.workspace?.role)||!S.workspace.userId||!S.workspace.sessionId||!['global','vn'].includes(S.workspace.market))return null;
 const accounts=(S.boot?.accounts||[]).filter(account=>typeof account?.id==='string'&&account.id);
 return{userId:S.workspace.userId,sessionId:S.workspace.sessionId,market:S.workspace.market,accountId:accounts.length===1?accounts[0].id:''};
};
const customerKey=identity=>`${prefix}customer:${encodeURIComponent(identity.userId)}:${identity.market}:${identity.accountId?encodeURIComponent(identity.accountId):'workspace'}`;
const key=()=>{
 const scoped=S.workspace?.role==='user'||S.workspace?.role==='admin'&&S.workspace.userId&&S.workspace.sessionId;
 if(scoped){const identity=customerIdentity();return identity?customerKey(identity):null;}
 // Legacy/local desktop administrators have no web-session identity. Preserve
 // A's original local draft behavior for that trusted workstation only.
 return `${prefix}${isDeviceWorkspace?savedDevice()?.deviceId||'unpaired':'local'}`;
};
const sameCustomer=(value,identity)=>value?.version===2&&value.userId===identity.userId&&value.sessionId===identity.sessionId&&value.market===identity.market&&value.accountId===identity.accountId;
export function readContentDraft(){
 if(!['admin','device','user'].includes(S.workspace?.role))return {text:'',platform:'通用'};
 const identity=customerIdentity(),storageKey=key();if(!storageKey)return {text:'',platform:'通用'};
 try{const value=JSON.parse(localStorage.getItem(storageKey)||'null');
  const versionOk=identity?sameCustomer(value,identity):value?.version===1;
  if(versionOk&&typeof value.text==='string'&&value.text.length<=20000&&platforms.includes(value.platform))return value;
 }catch{}
 return {text:'',platform:'通用'};
}
export function saveContentDraft(text,platform){
 if(!['admin','device','user'].includes(S.workspace?.role))return false;
 const identity=customerIdentity(),storageKey=key();if(!storageKey)return false;
 try{if(text)localStorage.setItem(storageKey,JSON.stringify(identity?{version:2,...identity,text,platform}:{version:1,text,platform}));else localStorage.removeItem(storageKey);return true;}catch{return false;}
}
