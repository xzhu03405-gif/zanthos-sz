import {api} from './api.js';
import {S} from './state.js';
import {esc} from './util.js';
import {auditView,loadAudit,bindAudit} from './ai-audit.js';
import {creatorDashboardView,bindCreatorDashboard} from './creator-dashboard.js';
import {strategyView,loadStrategy,bindStrategy} from './ip-strategy.js';
import {workflowView,loadWorkflow,bindWorkflow} from './content-workflow.js';
import {getLanguage,t} from './ui-preferences.js';
import {UNION_OPERATION_TABS,isUnionOperationTab,unionOperationsView,bindUnionOperations} from './customer-union-features.js';
let loading=null,lastLoad=0,loadError='';
export function loadOperations(render,{force=false}={}){
  if(isUnionOperationTab(S.opsTab))return Promise.resolve();
  void loadWorkflow(render,{force});
  void loadAudit(render,force);
  void loadStrategy(render,force);
  if(loading)return loading;if(!force&&Date.now()-lastLoad<30000)return;
  loading=Promise.allSettled([api('/api/operations'),api('/api/creator/dashboard')]).then(([data,dashboard])=>{
    if(data.status==='fulfilled')S.operations=data.value;
    if(dashboard.status==='fulfilled')S.creatorDashboard=dashboard.value;
    loadError=[data,dashboard].filter(r=>r.status==='rejected').map(r=>r.reason.message).join(' · ');
    lastLoad=Date.now();if(S.tab==='operations')render();
  }).finally(()=>{loading=null;});return loading;
}
/** AI 智能运营 的二级页面。每页只渲染自己那块，不再是四段叠一页。 */
const OPS_TABS=[
  {key:'overview',label:'总览'},
  {key:'accounts',label:'账号数据'},
  {key:'audit',label:'AI 审核'},
  {key:'rules',label:'创作者优化意见'},
];
export function viewOperations(){
  const data=S.operations;
  const available=[...OPS_TABS,...UNION_OPERATION_TABS];
  const active=available.some(t=>t.key===S.opsTab)?S.opsTab:'overview';
  const warning=loadError&&!isUnionOperationTab(active)?`<section class="section"><p class="audit-warning" role="status">没有读到运营数据。已有记录没有改变。原因：<span>${esc(loadError)}</span></p><button class="mini-btn" data-operations-retry>重新读取运营数据</button></section>`:'';
  const tabs=`<nav class="ops-tabs" role="tablist" aria-label="AI 智能运营分页">${available.map(t=>`<button class="ops-tab${t.key===active?' on':''}" role="tab" aria-selected="${t.key===active}" data-ops-tab="${t.key}">${esc(t.label)}</button>`).join('')}</nav>`;
  const body=isUnionOperationTab(active)?unionOperationsView():active==='overview'?workflowView()+strategyView()
    :active==='accounts'?(loadError&&!S.creatorDashboard?'':creatorDashboardView())
    :active==='audit'?auditView()
    :(data?`<section class="section creator-guidance"><div class="section-title"><div><h3>创作者优化意见</h3><p class="hint">依据账号数据与本地规则生成，优先展示可直接执行的建议。</p></div><span class="badge">本地分析</span></div>${data.accounts.map(a=>`<article class="audit-finding"><h4 translate="no">${esc(a.name)}</h4>${a.actions.map(x=>`<p><b>${esc(x.title)}</b> · <span translate="no">${esc(getLanguage()==='en'?t(x.actionEn||x.action):x.action)}</span></p>`).join('')}</article>`).join('')}</section>`:'<section class="section"><p class="hint">正在读取创作者优化意见…</p></section>');
  return `<div class="page-heading"><div><p class="eyebrow">洞察变化 · 判断下一步</p><h2>AI 智能运营</h2><p class="desc">IP 运营方向、实际变化与网页模型审阅</p></div></div>${tabs}${warning}${body}`;
}
export function bindOperations(render){
  document.querySelector('[data-operations-retry]')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await loadOperations(render,{force:true});}finally{if(b.isConnected)b.disabled=false;}});
  document.querySelectorAll('[data-ops-tab]').forEach(b=>b.addEventListener('click',()=>{
    const next=b.dataset.opsTab;if(!next||next===S.opsTab)return;
    S.opsTab=next;render();
    if(next==='audit')void loadAudit(render);else if(next==='overview')void loadStrategy(render);
  }));
  bindWorkflow(render);bindStrategy(render);bindAudit(render);bindCreatorDashboard(render,(r,force)=>loadOperations(r,{force}));
  if(isUnionOperationTab(S.opsTab))bindUnionOperations(render);
}
// unref：轮询只用于页面刷新，不应阻止 Node 进程退出（测试导入本模块时会挂住）。
setInterval(()=>{if(S.tab==='operations'&&S.creatorDashboard?.accounts.some(a=>a.collecting))void loadOperations(()=>window.dispatchEvent(new Event('operations-updated')),{force:true});},4000).unref?.();
