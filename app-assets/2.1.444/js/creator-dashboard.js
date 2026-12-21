import {S,platOf} from './state.js';
import {isMobileClient,t,getLanguage} from './ui-preferences.js';
import {esc,fmtNum,fmtTime,toast} from './util.js';
import {api} from './api.js';
import {chartPreview,openTrendChart,videoTilePlot} from './trend-chart.js';
import {isCustomerWorkspace} from './customer-workspace.js';
export {chartSvg} from './trend-chart.js';
const states={verified:'本人身份已核对',saved:'已保存登录 · 待核验',pending:'等待官网结果',verification:'待安全验证',monitoring:'监测账号 · 公开数据'};
const number=(p)=>p?`${p.precision==='lower-bound'?'≥ ':['approximate','rounded'].includes(p.precision)?'约 ':''}${p.unit==='%'?Number(p.value.toFixed(2)):fmtNum(p.value)}${p.unit==='%'?'%':''}`:'—';
const date=ts=>new Date(ts).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
export function selectedCreator(accounts){
  if(accounts.length===1){S.creatorKey=accounts[0].key;return accounts[0];}
  const selected=accounts.find(a=>a.key===S.creatorKey);if(!selected)S.creatorKey=null;return selected||null;
}
/* 作品图块：每条作品的主指标大数字 + 本日/较上次增减 + 可悬停读数的采样走势。
   增减口径由后端计算（本日=今日 00:00 起首个采样→最新；较上次=最新→上一采样），
   只有两端都是精确读数才给值，约数一律显示 —，不推算。 */
const videoMetricState={},videoSeriesCache=new Map();
function currentVideoMetric(account){
  const data=account?.videos;if(!data?.videos?.length)return null;
  const preferred=videoMetricState[account.key];
  return data.metrics.some(m=>m.key===preferred)?preferred:data.primaryMetric;
}
function videoSeries(accountId,metric,render){
  const key=accountId+':'+metric,cached=videoSeriesCache.get(key);
  if(cached)return cached;
  const pending={videos:{}};
  videoSeriesCache.set(key,pending);
  api(`/api/creator/videos/${encodeURIComponent(accountId)}/${encodeURIComponent(metric)}`)
    .then(result=>{pending.videos=result?.videos||{};})
    .catch(()=>{pending.failed=true;})
    .finally(()=>render());
  return pending;
}
const delta=value=>value===null?'—':`${value>0?'+':''}${fmtNum(value)}`;
const deltaClass=value=>value===null?'flat':value>0?'up':value<0?'down':'flat';
function videoTilesView(account){
  const data=account.videos;if(!data?.videos?.length)return '';
  const metric=currentVideoMetric(account);if(!metric)return '';
  const meta=data.metrics.find(m=>m.key===metric)||{key:metric,label:metric,unit:''};
  const series=account.accountId?videoSeries(account.accountId,metric,videoTilesRenderHook):null;
  const outOfSample=data.videos.filter(v=>!v.titled).length;
  return `<section class="section creator-videos" data-creator-videos="${esc(account.key)}">
    <div class="acc-top"><div><h4>作品图块</h4><p class="hint">每条作品一块：主指标当前值、本日与较上次的增减、以及采样走势。悬停图上任意一点可读出该时刻的时间与数值。</p></div></div>
    <div class="chips">${data.metrics.map(m=>`<button class="chip ${m.key===metric?'on':''}" data-video-metric="${esc(m.key)}">${esc(t(m.label))}</button>`).join('')}</div>
    ${outOfSample?`<p class="hint">其中 ${outOfSample} 条已退出当前采样，仍保留历史采样，标题以编号表示。</p>`:''}
    <div class="video-tile-grid">${data.videos.map(v=>{
      const m=v.metrics[metric];if(!m)return '';
      const points=series?.videos?.[v.id]||[];
      return `<article class="section video-tile" data-video-id="${esc(v.id)}" style="--plat-color:${platOf(account.platform).color}">
        <div class="video-tile-head"><b translate="no">${esc(v.title)}</b><span class="hint">${v.publishedAt?esc(fmtTime(v.publishedAt)):''}</span></div>
        <div class="creator-big">${number(m)}<span>${m.unit&&m.unit!=='%'?esc(t(m.unit)):''}</span></div>
        <p class="video-tile-deltas"><span class="video-delta ${deltaClass(m.todayDelta)}"><i>本日</i>${esc(delta(m.todayDelta))}</span><span class="video-delta ${deltaClass(m.lastDelta)}"><i>较上次</i>${esc(delta(m.lastDelta))}</span></p>
        ${videoTilePlot(points,t(meta.label),`data-video-chart="${esc(v.id)}"`,{unit:m.unit,emptyText:'该作品暂无该指标的采样记录'})}
        <p class="hint">${v.samples} 个采样 · 采集于 ${esc(fmtTime(v.capturedAt))}${m.todayDelta===null&&m.lastDelta===null?' · 尚无精确可比读数':''}</p>
      </article>`;
    }).join('')}</div>
  </section>`;
}
let videoTilesRenderHook=()=>{};
export function creatorDashboardView(){
  const accounts=S.creatorDashboard?.accounts;if(!accounts)return '<section class="section"><h3>创作者与直播图表</h3><p class="hint">正在读取创作者、直播与会员数据…</p></section>';
  const selected=selectedCreator(accounts);
  if(!accounts.length)return '<section class="section"><h3>创作者与直播图表</h3><p class="desc">添加监测账号后查看公开数据；直播会员、完播率等指标以平台实际授权和公开范围为准。</p></section>';
  if(!selected)return `<section class="section"><h3>选择账号图表</h3><p class="desc">已保存 ${accounts.length} 个账号，点击查看图表。</p></section><div class="creator-grid">${accounts.map(a=>{
    const p=platOf(a.platform);return `<button class="acc-card creator-account-pick" data-creator-select="${esc(a.key)}" style="--plat-color:${p.color}"><div class="acc-top"><b translate="no">${esc(a.name)}</b><span class="badge">${esc(p.label)}</span></div><p class="hint">${esc(states[a.state]||'登录待核验')}</p><div class="creator-pick-metrics">${a.charts.filter(c=>(a.publicOnly?['followers','paidUsers','shares']:['followers','paidUsers','completionRate']).includes(c.key)).map(c=>`<span>${esc(c.label)}<strong>${number(c.latest)}</strong></span>`).join('')}</div><span class="hint">查看账号图表 →</span></button>`;
  }).join('')}</div>`;
  const p=platOf(selected.platform),days=S.creatorDays||7,cutoff=Date.now()-days*86400000;
  return `<section class="section" data-creator-detail="${esc(selected.key)}">
    <div class="acc-top"><div><p class="hint">${esc(p.label)} · ${selected.publicOnly?'公开数据':'创作者后台'}</p><h3 translate="no">${esc(selected.name)}</h3><span class="hint">${esc(states[selected.state]||'登录待核验')}</span></div><div class="actions">${accounts.length>1?'<button class="mini-btn" data-creator-back>切换账号</button>':''}<button class="mini-btn" data-creator-sync="${esc(selected.key)}" ${selected.collecting?'disabled':''}>${selected.collecting?'同步中…':'同步数据'}</button>${isMobileClient?'':'<button class="mini-btn" data-creator-manage>管理登录</button>'}</div></div>
    <p class="desc">优先同步创作者后台；缺项用已抓取的主页数据补充。统计周期、作品范围和来源分别标注。</p>
    ${selected.mappingNote?`<p class="hint">${esc(selected.mappingNote)}</p>`:''}
    ${selected.platform==='youtube'&&!selected.publicOnly?`<p>付费会员人数：<strong>${selected.members==null?'—':fmtNum(selected.members)}</strong> <span class="hint">所选频道创作者授权</span></p>`:''}
    <div class="chips">${[1,7,30].map(n=>`<button class="chip ${n===days?'on':''}" data-creator-days="${n}">${n===1?'24 小时':n+' 天'}</button>`).join('')}</div></section>
    <div class="creator-chart-grid">${selected.charts.map(c=>{
      const points=c.points.filter(v=>v.ts>=cutoff);const last=points.at(-1)||null;
      const delta=points.length>1&&last.precision==='exact'?Math.round((last.value-points[0].value)*100)/100:null;
      return `<article class="section creator-metric" data-creator-metric="${c.key}" style="--plat-color:${p.color}"><div class="acc-top"><h4>${esc(c.label)}${c.subtitle?' · '+esc(c.subtitle):''}</h4><span class="badge">${c.source==='creator'?'创作者后台':c.source==='live'?'直播 / 会员':c.source==='native'?'App 主页':c.source==='public'?'主页汇总':'待同步'}</span></div><div class="creator-big">${number(last)}<span>${last&&last.unit!=='%'?esc(last.unit):''}</span></div>
        <p class="creator-change">${delta===null?'该范围内暂无可比变化':`${delta>0?'+':''}${delta} ${last.unit==='%'?'个百分点':last.unit} · 所选范围首尾变化`}</p>
        ${chartPreview(points,c.label,`data-creator-chart="${esc(c.key)}"`,{unit:last?.unit,emptyText:c.latest?'所选时间范围暂无采样':c.note})}
        <p class="hint">${esc(c.note)}${last?.coverage?' · '+last.coverage+'/'+last.total+' 条作品':''}</p><p class="hint">${last?esc(last.period)+' · 采集于 '+fmtTime(last.ts):c.latest?'该时间范围没有采样；最近数据 '+fmtTime(c.latest.ts):'暂无数据'}${c.stale?' · 历史数据，待更新':''}</p>
        ${points.length?`<details><summary>查看采样数据</summary><div class="ops-table-wrap"><table class="ops-table"><thead><tr><th>时间</th><th>${esc(c.label)}</th></tr></thead><tbody>${points.slice(-60).reverse().map(v=>`<tr><td>${date(v.ts)}</td><td>${number(v)}${v.unit==='%'?'':' '+esc(v.unit)}</td></tr>`).join('')}</tbody></table></div></details>`:''}</article>`;
    }).join('')}</div>${videoTilesView(selected)}`;
}
/** 悬停读数：每个采样点都是命中目标，读数写进图块内的 <output>，并用游标点标出当前位置。 */
function bindVideoTiles(render){
  const grid=document.querySelector('.creator-videos');if(!grid)return;
  grid.querySelectorAll('.video-tile-plot').forEach(plot=>{
    const readout=plot.querySelector('.trend-readout'),cursor=plot.querySelector('.trend-cursor');
    plot.addEventListener('pointermove',event=>{
      const hit=event.target?.closest?.('.trend-hit');
      if(!hit||!plot.contains(hit))return;
      if(readout){readout.textContent=hit.dataset.hoverText||'';readout.hidden=false;}
      if(cursor){cursor.setAttribute('cx',hit.getAttribute('cx'));cursor.setAttribute('cy',hit.getAttribute('cy'));cursor.hidden=false;}
    });
    plot.addEventListener('pointerleave',()=>{if(readout)readout.hidden=true;if(cursor)cursor.hidden=true;});
    plot.addEventListener('focus',()=>{if(readout)readout.hidden=true;});
  });
  grid.querySelectorAll('[data-video-chart]').forEach(plot=>plot.addEventListener('click',()=>{
    const account=selectedCreator(S.creatorDashboard?.accounts||[]);if(!account)return;
    const metric=currentVideoMetric(account);if(!metric)return;
    const video=account.videos.videos.find(v=>v.id===plot.dataset.videoChart);if(!video)return;
    const points=videoSeriesCache.get(account.accountId+':'+metric)?.videos?.[video.id]||serverPointsFallback(video,metric);
    const label=(account.videos.metrics.find(m=>m.key===metric)||{}).label||metric;
    openTrendChart(points,t(label),{accountName:video.title,unit:video.metrics[metric]?.unit,axisLabel:t(label),trigger:plot});
  }));
}
/** 走势还没取回来时，至少用已知的增减端点画出可读的两点，避免点击后弹空白。 */
function serverPointsFallback(video,metric){
  const m=video.metrics[metric];if(!m)return [];
  if(m.todayCapturedAt&&m.todayDelta!==null)return [{ts:m.todayCapturedAt,value:m.value-m.todayDelta,precision:'exact',unit:m.unit},{ts:video.capturedAt,value:m.value,precision:'exact',unit:m.unit}];
  if(m.lastCapturedAt&&m.lastDelta!==null)return [{ts:m.lastCapturedAt,value:m.value-m.lastDelta,precision:'exact',unit:m.unit},{ts:video.capturedAt,value:m.value,precision:'exact',unit:m.unit}];
  return [{ts:video.capturedAt,value:m.value,precision:m.precision,unit:m.unit}];
}
const autoRuns=new Map();
export function bindCreatorDashboard(render,reload){
  document.querySelectorAll('[data-creator-select]').forEach(b=>b.addEventListener('click',()=>{S.creatorKey=b.dataset.creatorSelect;render();window.scrollTo(0,0);}));
  document.querySelector('[data-creator-back]')?.addEventListener('click',()=>{S.creatorKey=null;render();});
  document.querySelectorAll('[data-creator-days]').forEach(b=>b.addEventListener('click',()=>{S.creatorDays=Number(b.dataset.creatorDays);render();}));
  document.querySelector('[data-creator-manage]')?.addEventListener('click',()=>{if(isMobileClient)return;window.__zanthosOpenTab?.('self');document.getElementById('creatorLoginPanel')?.scrollIntoView({behavior:'smooth',block:'start'});});
  const sync=async(key,silent=false)=>{autoRuns.set(key,Date.now());try{
    const account=(S.creatorDashboard?.accounts||[]).find(item=>item.key===key);
    if(isCustomerWorkspace()&&!account?.accountId)throw Error('当前账号尚未建立本人采集作用域');
    const result=isCustomerWorkspace()
      ?await api('/api/portal/accounts/'+encodeURIComponent(account.accountId)+'/refresh',{method:'POST'})
      :await api('/api/creator/dashboard/refresh',{method:'POST',body:JSON.stringify({key})});
    await reload(render,true);
    if(result.cooldown&&!silent)toast('本轮已同步，五分钟后可再次采集；现有图表可正常查看');
  }catch(e){if(!silent)toast(e.message);}};
  document.querySelector('[data-creator-sync]')?.addEventListener('click',e=>{e.currentTarget.disabled=true;void sync(e.currentTarget.dataset.creatorSync);});
  const selected=selectedCreator(S.creatorDashboard?.accounts||[]);
  videoTilesRenderHook=render;
  document.querySelectorAll('[data-video-metric]').forEach(b=>b.addEventListener('click',()=>{
    if(!selected)return;videoMetricState[selected.key]=b.dataset.videoMetric;render();
  }));
  bindVideoTiles(render);
  document.querySelectorAll('[data-creator-chart]').forEach(b=>b.addEventListener('click',()=>{
    const chart=selected?.charts.find(c=>c.key===b.dataset.creatorChart);if(!chart)return;
    openTrendChart(chart.points.filter(p=>p.ts>=Date.now()-(S.creatorDays||7)*86400000),chart.label,{accountName:selected.name,unit:chart.latest?.unit,note:chart.note,trigger:b,axisLabel:chart.label});
  }));
  if(selected&&!selected.collecting&&Date.now()-(autoRuns.get(selected.key)||selected.lastRefreshAt||0)>300000)void sync(selected.key,true);
}
