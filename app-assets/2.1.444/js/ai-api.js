import {api} from './api.js';
import {esc,toast} from './util.js';
let settings=null,draft=null;
export let auditTransport='web';
let initialized=false;
export function setAuditTransport(value){auditTransport=value;}
export function acceptApiSettings(value){
 settings=value;
 const providers=Array.isArray(value?.providers)?value.providers:[];
 if(!initialized){auditTransport=providers.some(p=>p.hasKey)?'api':'web';initialized=true;}
 if(!draft)selectProvider(value?.selected||'openai');
}
function selectProvider(id){
 const p=Array.isArray(settings?.providers)?settings.providers.find(p=>p.id===id):null;if(!p)return;
 draft={provider:p.id,model:p.model,endpoint:p.endpoint,apiKey:'',dirty:false};
}
export function auditApiProvider(){if(draft?.dirty)throw Error('请先保存 API 配置');return draft?.provider;}
export function apiConfigView(running){
 const p=Array.isArray(settings?.providers)?settings.providers.find(p=>p.id===draft?.provider):null;if(!p)return '';
 return `<div class="audit-api-config"><div class="audit-controls"><label for="auditApiProvider">官方平台</label><select id="auditApiProvider" ${running?'disabled':''}>${settings.providers.map(x=>`<option value="${x.id}" ${x.id===p.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select><a href="${esc(p.docs)}" target="_blank" rel="noopener noreferrer">官方 API 文档</a></div>
 <div class="audit-controls"><label for="auditApiEndpoint">接口地区</label><select id="auditApiEndpoint" ${running?'disabled':''}>${p.endpoints.map(x=>`<option translate="no" value="${esc(x)}" ${x===draft.endpoint?'selected':''}>${esc(new URL(x).hostname)}</option>`).join('')}</select></div>
 <div class="audit-controls"><label for="auditApiModel">模型 ID</label><input id="auditApiModel" translate="no" value="${esc(draft.model)}" maxlength="160" autocomplete="off" ${running?'disabled':''}></div>
 <p class="hint">填写官网控制台中已开通的文本模型 ID；密钥与接口地区须一致。</p>
 <div class="audit-controls"><label for="auditApiKey">API Key</label><input id="auditApiKey" type="password" value="${esc(draft.apiKey)}" autocomplete="new-password" maxlength="4096" placeholder="${p.hasKey?'已保存；留空保留原密钥':'粘贴官网 API Key'}" ${running?'disabled':''}></div>
 <p class="hint">密钥加密保存在本机，不在网页回显。测试和审核按平台 API 用量计费。</p>
 <div class="audit-controls"><button class="mini-btn" id="auditApiSave" ${running?'disabled':''}>保存 API 配置</button><button class="mini-btn" id="auditApiTest" ${running||!p.hasKey?'disabled':''}>测试连接</button>${p.hasKey?`<button class="mini-btn danger" id="auditApiRemove" ${running?'disabled':''}>删除该平台密钥</button>`:''}<span class="hint">${p.hasKey?'密钥已保存':'尚未配置密钥'}</span></div></div>`;
}
export function bindApiConfig(render,reload){
 document.getElementById('auditApiProvider')?.addEventListener('change',e=>{selectProvider(e.target.value);render();});
 for(const [id,key]of [['auditApiEndpoint','endpoint'],['auditApiModel','model'],['auditApiKey','apiKey']]){
  document.getElementById(id)?.addEventListener(key==='endpoint'?'change':'input',e=>{draft[key]=e.target.value;draft.dirty=true;});
 }
 const action=(id,fn)=>document.getElementById(id)?.addEventListener('click',async e=>{
  const b=e.currentTarget;b.disabled=true;try{await fn();}catch(error){toast(error.message);}finally{if(b.isConnected)b.disabled=false;}
 });
 action('auditApiSave',async()=>{
  const result=await api('/api/ai-audit/api-config',{method:'POST',body:JSON.stringify(draft)});
  settings=result;selectProvider(result.selected);toast('API 配置已保存');await reload(render,true);
 });
 action('auditApiRemove',async()=>{
  const provider=draft.provider;
  const result=await api('/api/ai-audit/api-config',{method:'POST',body:JSON.stringify({provider,removeKey:true})});
  settings=result;selectProvider(provider);toast('该平台密钥已删除');await reload(render,true);
 });
 action('auditApiTest',async()=>{
  const result=await api('/api/ai-audit/api-test',{method:'POST',body:JSON.stringify({provider:auditApiProvider()})});
  toast(result.note);
 });
}
