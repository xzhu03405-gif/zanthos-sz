import {metricQuality} from './metric-quality.js';
import {portalMetricState,portalMetricSourceTime} from './portal-metric-state.js';
// Exports intentionally use a field whitelist rather than the bootstrap object.
const validNumber=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
export function portalAccountState(account,now=Date.now()){
 const s=account?.latest||{};
 if(account?.enabled===false)return 'paused';
 const auth=s.authState?.state;
 if(s.loginRequired||s.sessionExpired===true||['expired','signed-out','login-incomplete'].includes(auth))return 'signin';
 if(s.verificationRequired||s.youtubeStudioLoginRequired||s.superFansLoginRequired||['restricted','banned','permission-denied'].includes(s.status))return 'needsOps';
 if(s.ok===false||s.error||s.status==='unknown')return 'attention';
 if(typeof s.ts!=='number'||!Number.isFinite(s.ts)||s.ts<=0)return 'pending';
 const quality=metricQuality(s,'followers',now);
 if(!quality.known)return 'missing';
 if(quality.stale)return 'stale';
 if(quality.precision==='lower-bound')return 'lowerBound';
 return 'healthy';
}
export function accountExportRows(accounts=[]){return accounts.map(a=>{const followers=metricQuality(a.latest,'followers'),paid=metricQuality(a.latest,'paidUsers');return{accountId:String(a.id||''),platform:String(a.platform||''),name:String(a.name||''),uid:String(a.uid||''),role:a.role==='benchmark'?'benchmark':'own',tags:Array.isArray(a.tags)?a.tags.map(String).join(' | '):'',enabled:a.enabled!==false,status:portalAccountState(a),followers:followers.known?a.latest.followers:null,paidUsers:paid.known?a.latest.paidUsers:null,snapshotAt:validNumber(a.latest?.ts),followersSourceUpdatedAt:portalMetricSourceTime(a.latest,'followers'),paidUsersSourceUpdatedAt:portalMetricSourceTime(a.latest,'paidUsers'),followersState:portalMetricState({account:a,metric:'followers'}).state,paidUsersState:portalMetricState({account:a,metric:'paidUsers'}).state,followersPrecision:followers.precision,paidUsersPrecision:paid.precision,source:typeof a.latest?.source==='string'?a.latest.source:null,warning:typeof a.latest?.warn==='string'?a.latest.warn:null};});}
export function csvCell(value){
 if(value===null||value===undefined)return '';
 if(typeof value==='number')return Number.isFinite(value)?String(value):'';
 let text=String(value);if(/^[\s\u0000-\u001f]*[=+\-@]/u.test(text)||/^[\t\r\n]/u.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export function accountCsv(accounts){const rows=accountExportRows(accounts),keys=['accountId','platform','name','uid','role','tags','enabled','status','followers','paidUsers','snapshotAt','followersSourceUpdatedAt','paidUsersSourceUpdatedAt','followersPrecision','paidUsersPrecision','source','warning','followersState','paidUsersState'];return '\uFEFF'+[keys.map(csvCell).join(','),...rows.map(row=>keys.map(k=>csvCell(row[k])).join(','))].join('\r\n');}
export function downloadBlob(data,type,filename){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=String(filename).replace(/[\\/<>:"|?*\u0000-\u001f]/g,'_');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function downloadWorkflowExport(result){if(typeof result?.base64!=='string'||!result.filename)throw Error('Invalid export response');const binary=atob(result.base64),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));downloadBlob(bytes,result.type||'application/octet-stream',result.filename);}
