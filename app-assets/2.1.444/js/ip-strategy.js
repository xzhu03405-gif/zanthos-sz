import {t,getLanguage} from './ui-preferences.js';
import {api} from './api.js';
import {esc,fmtTime,fmtNum,toast} from './util.js';
import {S} from './state.js';
import {chartPreview,openTrendChart} from './trend-chart.js';
let data=null,selected='',loading,lastLoad=0,network='auto',autoUpdate=true,loadError='';
const drafts=new Map();
const unit=()=>data?.units.find(u=>u.key===selected)||data?.units[0];
const draftKey=u=>u.key+':'+u.scope;
export function loadStrategy(render,force=false){
 if(loading)return loading;if(!force&&Date.now()-lastLoad<10000)return;
 loading=api('/api/ip-strategy').then(d=>{data=d;loadError='';lastLoad=Date.now();if(!d.units.some(u=>u.key===selected))selected=d.units[0]?.key||'';if(S.tab==='operations')render();})
 .catch(e=>{lastLoad=Date.now();loadError=e.message;if(S.tab==='operations')render();}).finally(()=>loading=null);return loading;
}
function analysisRows(rows,label){return rows?.length?`<div class="strategy-analysis"><h4>${label}</h4>${rows.map(r=>`<article class="audit-finding"><b><span translate="no">${esc(r.title)}</span></b><p><span translate="no">${esc(r.reason)}</span></p><p><b>接着怎么做：</b><span translate="no">${esc(r.action)}</span></p><p class="hint"><b>怎么判断有效：</b><span translate="no">${esc(r.check)}</span></p><small>依据 ${r.evidenceIds.map(esc).join('、')}</small></article>`).join('')}</div>`:'';}
function measuredData(u){
 const accounts=u.accounts||[];
 if(!accounts.some(a=>a.charts.some(c=>c.latest)))return '';
 return `<details class="strategy-measurements" data-ui-key="strategy-data-${esc(u.key)}" open><summary>这个IP的运营数据 · 按平台查看</summary>${accounts.map(a=>{
  const known=a.charts.filter(c=>c.latest),missing=a.charts.filter(c=>!c.latest).map(c=>c.label);
  // 账号历史累计（period 含「累计」）只增不减，说明不了近期表现：移出主视图，收进折叠区。
  const isCumulative=c=>/累计/.test(c.latest?.period||'');
  const primary=known.filter(c=>!isCumulative(c)),totals=known.filter(isCumulative);
  const card=c=>{
   const v=c.latest,rounded=['approximate','rounded','lower-bound'].includes(v.precision),points=c.points.filter(p=>p.ts>=Date.now()-86400000);
   const display=rounded?(getLanguage()==='en'?fmtNum(v.value):(v.display||fmtNum(v.value).replace(/w$/,'万'))):Number(v.value).toLocaleString('zh-CN',{maximumFractionDigits:2});
   return `<article class="strategy-metric" data-strategy-metric="${esc(c.key)}"><div class="acc-top"><b>${esc(c.label)}</b><span class="badge">${c.source==='native'?'App 主页':c.source==='creator'?'创作者后台':'主页数据'}</span></div><div class="creator-big">${v.precision==='lower-bound'?'≥ ':rounded?'约 ':''}${esc(display)}<span>${esc(v.unit)}</span></div>${chartPreview(points,c.label,`data-strategy-chart="${esc(c.key)}" data-chart-account="${esc(a.id)}"`,{unit:v.unit})}<p class="hint">${esc(c.note)}</p><p class="hint">${esc(v.period)} · ${fmtTime(v.ts)}${c.stale?' · 历史数据，待更新':''}</p></article>`;
  };
  return `<div class="strategy-platform-data" data-strategy-account="${esc(a.id)}"><h4><span>${esc(a.platformLabel)}</span> · <span translate="no">${esc(a.name)}</span></h4>${primary.length?`<div class="strategy-metric-grid">${primary.map(card).join('')}</div>`:'<p class="hint">暂无体现近期表现的指标；该账号当前只有历史累计数据。</p>'}${totals.length?`<details class="strategy-cumulative"><summary>历史累计 · 只增不减，不代表近期表现</summary><div class="strategy-metric-grid">${totals.map(card).join('')}</div></details>`:''}${missing.length?`<p class="hint">尚无数据：${missing.map(esc).join('、')}。完播率等待创作者后台同步。</p>`:''}</div>`;
 }).join('')}</details>`;
}
/** 同一 IP 下常有多个同平台账号；平台名按数量聚合成「抖音 ×4」，不重复列一遍。 */
function platformSummary(list=[]){
 const count=new Map();
 for(const p of list){const label=t(p);count.set(label,(count.get(label)||0)+1);}
 return [...count].map(([label,n])=>n>1?`${label} ×${n}`:label).join(' / ');
}
export function strategyView(){
 const warning=loadError?`<p class="audit-warning" role="status">没有读到这个 IP 的资料。已保存的资料没有改变。原因：<span>${esc(loadError)}</span></p><button class="mini-btn" data-strategy-retry>重新读取这个 IP 的数据</button>`:'';
 if(!data)return `<section class="section"><h3>IP 战略建议</h3>${warning||'<p class="hint">正在整理已有资料…</p>'}</section>`;
 const u=unit();if(!u)return `<section class="section"><h3>IP 战略建议</h3>${warning}<p class="hint">添加账号后，可以按IP分析运营方向。</p></section>`;
 const profile=drafts.get(draftKey(u))||u.profile,dirty=drafts.has(draftKey(u)),job=u.job,r=u.latest,running=job?.state==='running',anyRunning=data.units.some(x=>x.job?.state==='running');
 return `<section class="section ip-strategy" aria-labelledby="strategyTitle"><div class="acc-top"><div><p class="audit-kicker">围绕这个IP，判断下一步</p><h3 id="strategyTitle">IP 战略建议</h3></div><span class="badge">生成 + 同模型审阅</span></div>${warning}
 ${data.units.length>1?`<label class="strategy-select">选择 IP <select id="strategyIp">${data.units.map(x=>`<option translate="no" value="${esc(x.key)}" ${x.key===u.key?'selected':''}>${esc(x.name)} · ${esc(platformSummary(x.platforms))}</option>`).join('')}</select></label>`:`<p><b translate="no">${esc(u.name)}</b> · ${esc(platformSummary(u.platforms))}</p>`}
 ${u.alerts.map(a=>`<p class="audit-warning">${esc(a.text)} <span class="hint">${esc(a.explanation)}</span></p>`).join('')}
 ${measuredData(u)}
 <p class="desc">先结合你的定位、以往内容与实际变化判断方向，再联网补充公开信息。${u.evidenceCount?`已有 ${u.evidenceCount} 条历史标题可参考。`:'暂没有足够的历史内容；可以先补充下面的IP资料。'}</p>
 <details class="strategy-profile" data-ui-key="strategy-profile-${esc(u.key)}"><summary>IP 背景资料 · 已填 ${u.profileComplete} / 6 项${dirty?' · 有未保存修改':''}</summary><p class="hint">填你熟悉的部分即可；没有证据的叙事风格和受众特点，模型应说明未知。</p><form id="strategyProfile"><div class="strategy-profile-grid">${Object.entries(data.profileFields).map(([key,label])=>`<label>${esc(label)}<textarea id="strategyProfile-${key}" name="${key}" maxlength="1200" rows="3" placeholder="可留空">${esc(profile[key]||'')}</textarea></label>`).join('')}</div><button class="btn" type="submit">保存这个IP的资料</button><span id="strategyDraftNote" class="hint" aria-live="polite">${dirty?'有未保存修改':''}</span></form></details>
 <div class="audit-controls"><label for="strategyNetwork">智能服务区域</label><select id="strategyNetwork" ${anyRunning?'disabled':''}>${[['auto','根据网络自动选择'],['domestic','中国大陆可直接使用'],['global','需要海外网络']].map(([k,v])=>`<option value="${k}" ${network===k?'selected':''}>${v}</option>`).join('')}</select><button class="btn primary" id="strategyStart" ${anyRunning?'disabled':''}>${running?'正在整理建议…':r?'更新这个 IP 的建议':'生成这个 IP 的建议'}</button>${running?'<button class="mini-btn" id="strategyCancel">停止本次分析</button>':''}</div>
 <label class="hint strategy-auto"><input id="strategyAuto" type="checkbox" ${autoUpdate?'checked':''}> 本轮完成后，出现可靠涨跌时自动更新（至少间隔6小时）</label>
 <p class="hint" role="status" aria-live="polite">${esc(job?.note||'点击生成后开始联网；每轮只使用一个模型。')}${job?.providerName?' · '+esc(job.providerName):''}</p>
 ${r?`<div class="audit-result"><div class="acc-top"><h4>${running||job?.state==='failed'?'上次已完成的建议':'运营方向'}</h4><span class="hint">${fmtTime(r.completedAt)}</span></div>${u.dataChanged?'<p class="hint">资料或采样已更新；下面是上次审阅结论。</p>':''}<p class="strategy-conclusion"><span translate="no">${esc(r.result.strategy)}</span></p>${r.result.focus.length?`<h4>近期先抓这几件事</h4><ul>${r.result.focus.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${analysisRows(r.result.decline,'需要关注的下降')}${analysisRows(r.result.growth,'怎样保持这次提升')}<details><summary>这次审阅核对了什么</summary>${r.result.review.map(x=>`<p>${esc(x)}</p>`).join('')||'<p class="hint">模型未提供额外审阅说明。</p>'}<p class="hint">依据 ${r.result.evidenceIds.map(esc).join('、')}</p>${r.evidence.map(x=>`<p class="hint"><b>${esc(x.id)}</b> ${esc(x.text)}</p>`).join('')}</details><footer class="audit-attribution">${esc(r.attribution)}<p class="hint">两次回复均完成格式与引用核对；归因仍需后续数据验证。</p></footer></div>`:''}
 <details><summary>公开检索与数据使用</summary><p class="hint">${esc(data.privacy)}</p><p class="hint">${u.research?.cached?'当前采用此前检索的资料，未把旧摘要当成新结果。':u.research?.sources?.length?'以下是检索摘要，未确认同名资料属于这个IP。':'尚未取得可确认的公开检索结果。'}</p>${(u.research?.sources||[]).map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><span translate="no">${esc(s.title)}</span></a> <span class="hint">${s.identity==='target-link'?'链接包含目标标识':'同名待核实'}</span></p>`).join('')}</details></section>`;
}
export function bindStrategy(render){
 document.querySelector('[data-strategy-retry]')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await loadStrategy(render,true);}finally{if(b.isConnected)b.disabled=false;}});
 const u=unit();if(!u)return;
 document.querySelectorAll('[data-strategy-chart]').forEach(b=>b.addEventListener('click',()=>{
  const account=u.accounts.find(a=>a.id===b.dataset.chartAccount),chart=account?.charts.find(c=>c.key===b.dataset.strategyChart);if(!chart)return;
  openTrendChart(chart.points.filter(p=>p.ts>=Date.now()-86400000),chart.label,{accountName:account.name,platformLabel:account.platformLabel,unit:chart.latest?.unit,note:chart.note,trigger:b,axisLabel:chart.label});
 }));
 document.getElementById('strategyIp')?.addEventListener('change',e=>{selected=e.target.value;render();});
 document.getElementById('strategyNetwork')?.addEventListener('change',e=>network=e.target.value);
 document.getElementById('strategyAuto')?.addEventListener('change',e=>autoUpdate=e.target.checked);
 const form=document.getElementById('strategyProfile');
 form?.addEventListener('input',()=>{drafts.set(draftKey(u),Object.fromEntries(new FormData(form)));document.getElementById('strategyDraftNote').textContent='有未保存修改';});
 async function saveDraft(){const key=draftKey(u);if(!drafts.has(key))return;await api('/api/ip-strategy/profile',{method:'POST',body:JSON.stringify({key:u.key,profile:drafts.get(key)})});drafts.delete(key);}
 form?.addEventListener('submit',async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;try{await saveDraft();toast('IP资料已保存');await loadStrategy(render,true);}catch(e){toast(e.message);}finally{if(b.isConnected)b.disabled=false;}});
 document.getElementById('strategyStart')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await saveDraft();await api('/api/ip-strategy/start',{method:'POST',body:JSON.stringify({key:u.key,network,autoUpdate})});await loadStrategy(render,true);}catch(e){toast(e.message);await loadStrategy(render,true);}finally{if(b.isConnected)b.disabled=false;}});
 document.getElementById('strategyCancel')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await api('/api/ip-strategy/cancel',{method:'POST'});await loadStrategy(render,true);}catch(e){toast(e.message);}finally{if(b.isConnected)b.disabled=false;}});
}
// unref：轮询只为刷新页面，不应阻止 Node 进程退出（测试导入本模块会挂住）。
setInterval(()=>{if(S.tab==='operations'&&data?.units.some(u=>u.job?.state==='running'))void loadStrategy(()=>window.dispatchEvent(new Event('operations-updated')),true);},3000).unref?.();

