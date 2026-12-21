import {api} from './api.js';
import {esc,fmtTime,toast} from './util.js';
import {S} from './state.js';
import {contentText,contentPlatform,contentMediaId,contentReviewView,bindContentReview} from './content-review.js';
import {mediaBusy} from './content-media.js';
import {acceptApiSettings,apiConfigView,bindApiConfig,auditTransport,setAuditTransport,auditApiProvider} from './ai-api.js';
import {availabilityAvailable,availabilityNotice} from './availability.js';
let data=null,loading,lastLoad=0,network='auto',kind='content',loadError='';
export function selectContentAudit(){kind='content';}
const statusNames={available:'已实测可用',login:'需要登录，已跳过',verification:'安全验证，已跳过',region:'地区不可用',blocked:'访问受限',limit:'免费额度已用尽',network:'连接失败',layout:'界面未就绪',timeout:'回复超时',unavailable:'暂不可用',suspended:'已悬置',excluded:'已排除'};
export function loadAudit(render,force=false){
  if(loading)return loading;if(!force&&Date.now()-lastLoad<10000)return;
  loading=api('/api/ai-audit').then(d=>{data=d;loadError='';acceptApiSettings(d.api);lastLoad=Date.now();if(S.tab==='operations')render();}).catch(e=>{lastLoad=Date.now();loadError=e.message;if(S.tab==='operations')render();}).finally(()=>loading=null);return loading;
}
export function auditView(){
  const warning=loadError?`<p class="audit-warning" role="status">没有读到审核状态。已有内容没有改变。原因：<span>${esc(loadError)}</span></p><button class="mini-btn" data-audit-retry>重新读取审核数据</button>`:'';
  if(!data)return `<section class="section"><h3>AI 审核服务</h3>${warning||'<p class="hint">正在读取审核状态…</p>'}</section>`;
  const job=data.current,r=data.latest,running=job?.state==='running',statusAvailable=availabilityAvailable(data,'status');
  const contractNotice=label=>statusAvailable?`<div class="desc availability-notice" role="status" data-availability-key="status" data-availability-state="invalid" data-availability-read="false">${esc(label)}尚未读取 · 返回数据不完整</div>`:availabilityNotice(data,'status',label,{permission:true});
  const providers=Array.isArray(data.providers)?data.providers:null,references=Array.isArray(data.references)?data.references:null;
  const providerView=providers?providers.length?`<div class="audit-provider-grid">${providers.map(p=>`<article><b>${esc(p.name)}</b><span class="hint">${p.region==='domestic'?'内地':'全球'} · ${esc(statusNames[p.state]||'尚未验证')}</span>${p.note?`<p class="hint">${esc(p.note)}</p>`:''}<p class="hint">${esc(p.quotaStatus?.note||'剩余额度未知')}${p.quotaStatus?.allowed===false?' · 已暂停调配':''}</p>${p.quota?.resetAt?`<p class="hint">平台恢复时间 ${fmtTime(p.quota.resetAt)}</p>`:p.quotaStatus?.allowed===false&&p.quota?.recheckAt?`<p class="hint">本地重检时间 ${fmtTime(p.quota.recheckAt)}，并非平台承诺恢复</p>`:''}</article>`).join('')}</div>`:'<p class="hint" data-audit-empty="providers">暂无可用模型通道。</p>':contractNotice('模型通道');
  const referencesView=references?references.length?references.map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><span translate="no">${esc(s.title)}</span></a></p>`).join(''):'<p class="hint" data-audit-empty="references">暂无资料来源。</p>':contractNotice('资料来源');
  const severity={high:'优先处理',medium:'建议改进',low:'细节优化'};
  return `<section class="section audit-service" aria-labelledby="auditTitle"><div class="acc-top"><div><p class="audit-kicker">AI REVIEW</p><h3 id="auditTitle">AI 审核服务</h3></div><span class="badge">${auditTransport==='api'?'官方 API · 指定模型':'每次一个模型 · 跨次轮换'}</span></div>
    ${warning}${statusAvailable?'':availabilityNotice(data,'status','AI 审核状态',{permission:true})}<p class="desc">审阅文案、功能规则或已授权的源码，保留依据和修改建议。</p>
    <div class="audit-controls"><label for="auditTransport">接入方式</label><select id="auditTransport" ${running?'disabled':''}><option value="web" ${auditTransport==='web'?'selected':''}>免费网页通道</option><option value="api" ${auditTransport==='api'?'selected':''}>官方 API Key</option></select></div>
    ${auditTransport==='api'?(data.api?apiConfigView(running):contractNotice('官方 API 配置')):''}
    <div class="audit-controls"><label for="auditKind">审核内容</label><select id="auditKind" ${running?'disabled':''}><option value="content" ${kind==='content'?'selected':''}>文案审核</option><option value="rules" ${kind==='rules'?'selected':''}>通用功能规则</option><option value="source" ${kind==='source'?'selected':''}>相关源码 · 审核服务可靠性</option></select></div>
    ${kind==='content'?`${data.contentLibrary?'' :contractNotice('审核流程与词库')}${contentReviewView(data.contentLibrary,running)}`:''}
    ${kind==='source'?(data.sourcePurpose?`<p class="hint"><b>源码外发用途：</b>${esc(data.sourcePurpose)}<br>${auditTransport==='api'?'仅发送审核范围内的三个脱敏文件到所选官方 API。':'范围：任务调度、网页回传和审核接口三个代码文件；长文本源码通道当前使用已验证的秘塔。'}</p>`:contractNotice('源码外发用途')):''}
    <div class="audit-controls">${auditTransport==='web'?`<label for="auditNetwork">智能服务区域</label><select id="auditNetwork" ${running?'disabled':''}>${[['auto','根据网络自动选择'],['domestic','中国大陆可直接使用'],['global','需要海外网络']].map(([k,v])=>`<option value="${k}" ${network===k?'selected':''}>${v}</option>`).join('')}</select>`:''}<button class="btn primary" id="auditStart" ${running?'disabled':''}>${running?'正在检查…':r?(auditTransport==='api'?'重新检查':'重新检查并更换智能服务'):(kind==='content'?'检查文案':'检查应用')}</button>${running?'<button class="mini-btn" id="auditCancel">停止本次检查</button>':''}</div>
    <p class="hint" role="status" aria-live="polite">${esc(job?.note||(statusAvailable?'尚未发起审核':'审核状态尚未读取'))}${job?.providerName?' · '+esc(job.providerName):''}</p>
    ${auditTransport==='web'?(data.network?`<p class="hint">${esc(data.network?.region!=='api'&&data.network?.note||'启动时识别网络；识别不确定时允许手动选择')}。使用独立后台页面，不占用日常浏览器。</p>`:contractNotice('网络状态')):''}
    ${data.saveWarning?`<p class="audit-warning">${esc(data.saveWarning)}</p>`:''}
    ${r?`<div class="audit-result"><div class="acc-top"><h4>${job?.id!==r.id?'上次已完成审核':'审核结论'} · ${r.kind==='source'?'源码':r.kind==='content'?'文案审核':'功能规则'}</h4><span class="hint">${fmtTime(r.completedAt)}</span></div><p><span translate="no">${esc(r.result.summary)}</span></p>
      ${r.kind==='source'?`<details><summary>本次外发用途与清单 · ${r.manifest?.length||0} 个文件</summary><p>${esc(r.purpose)}</p><p class="hint">${esc(r.materialScope)}</p>${(r.manifest||[]).map(f=>`<p class="hint">${esc(f.file)} · ${f.lines} 行 · 外发 ${f.sentChars} 字符${f.redacted?' · 已替换敏感内容':''}<br>外发校验摘要：${esc(f.sentHash)}</p>`).join('')}</details>`:''}
      ${r.kind==='content'?`<button class="mini-btn" id="contentExport" data-id="${esc(r.id)}">导出 Word 报告</button><pre class="content-report" translate="no">${esc(r.result.reportText||'')}</pre>`:''}<div class="audit-findings">${r.result.findings.map(f=>`<article class="audit-finding" data-severity="${f.severity}"><div class="acc-top"><b><span translate="no">${esc(f.title)}</span></b><span class="badge">${severity[f.severity]} · ${f.certainty==='observed'?'材料内发现':'待验证'}</span></div><p><span translate="no">${esc(f.reason)}</span></p><p><b>怎么改：</b><span translate="no">${esc(f.fix)}</span></p><p class="hint"><b>怎么验收：</b><span translate="no">${esc(f.validation)}</span></p><p class="hint"><span translate="no">${esc(f.category)}</span> · 依据 ${f.evidenceIds.map(esc).join('、')}</p></article>`).join('')||(r.kind==='content'?'':'<p>模型未提出具体问题；不代表完整验收通过。</p>')}</div>
      ${r.result.uncertainties.length?`<details><summary>尚需核实的判断</summary>${r.result.uncertainties.map(t=>`<p class="hint">${esc(t)}</p>`).join('')}</details>`:''}
      <footer class="audit-attribution">由 ${esc(r.model)}大模型提供审阅 <span class="badge">审核模型</span><p class="hint">${esc(r.providerName)} · ${esc(r.modelVersion)} · AI 初审意见，尚不代表问题已经修复</p></footer>
      <details><summary>查看本次审核依据</summary>${r.evidence.map(e=>`<details class="audit-evidence"><summary>${esc(e.id)} · <span translate="no">${esc(e.title)}</span></summary><pre>${esc(e.text)}</pre></details>`).join('')}</details></div>`:''}
    <details class="audit-catalog"><summary>模型通道与运行状态</summary>${providerView}<p class="hint">需要登录或安全验证的通道自动跳过；模型可用性以当次实际结果为准。</p></details>
    <details><summary>资料来源与数据使用</summary><p class="hint">${esc(data.privacy||'资料使用范围尚未读取。')}</p>${referencesView}</details></section>`;
}
export function bindAudit(render){
  document.querySelector('[data-audit-retry]')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await loadAudit(render,true);}finally{if(b.isConnected)b.disabled=false;}});
  bindApiConfig(render,loadAudit);
  bindContentReview(render,loadAudit);
  document.getElementById('auditTransport')?.addEventListener('change',e=>{setAuditTransport(e.target.value);render();});
  document.getElementById('auditKind')?.addEventListener('change',e=>{kind=e.target.value;render();});
  document.getElementById('auditNetwork')?.addEventListener('change',e=>network=e.target.value);
  document.getElementById('auditStart')?.addEventListener('click',async e=>{if(mediaBusy()){toast('请等待文件文字提取完成');return;}const b=e.currentTarget;b.disabled=true;try{await api('/api/ai-audit/start',{method:'POST',body:JSON.stringify({network,kind,text:kind==='content'?contentText():undefined,mediaId:kind==='content'?contentMediaId():undefined,platform:kind==='content'?contentPlatform():undefined,transport:auditTransport,provider:auditTransport==='api'?auditApiProvider():undefined})});await loadAudit(render,true);}catch(e){toast(e.message);await loadAudit(render,true);}finally{if(b.isConnected)b.disabled=false;}});
  document.getElementById('auditCancel')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await api('/api/ai-audit/cancel',{method:'POST'});await loadAudit(render,true);}catch(e){toast(e.message);}finally{if(b.isConnected)b.disabled=false;}});
}
// unref：轮询只为刷新页面，不应阻止 Node 进程退出（测试导入本模块会挂住）。
setInterval(()=>{if(S.tab==='operations'&&data?.current?.state==='running')void loadAudit(()=>window.dispatchEvent(new Event('operations-updated')),true);},3000).unref?.();
