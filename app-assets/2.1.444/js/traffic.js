import {api} from './api.js';
import {esc,fmtNum,fmtTime,toast} from './util.js';
import {getLanguage,t,isNativeClient} from './ui-preferences.js';
import {chartPreview,openTrendChart} from './trend-chart.js';
import {warmInteractiveTrend} from './trend-interactive.js';
import {availabilityAvailable,availabilityNotice} from './availability.js';
// 2026-12-11 23:25（T-099）：补 comments / danmaku / charging —— 原表只有 6 项，
// 缺的三项会直接渲染英文 key（bilibili 弹窗里就露出 comments、danmaku）。
const labels={followers:'粉丝数',likes:'点赞数',saves:'收藏数',views:'观看 / 阅读次数',coins:'投币数',shares:'转发数',comments:'评论数',danmaku:'弹幕数',charging:'充电数'};
export function engagementView(metrics=[],{compact=false,key=''}={}) {
  if(!metrics.length)return '';
  if(compact){
    const scope=m=>m.scope==='video-sample'?'作品样本合计':'账号统计';
    const coverage=m=>m.scope==='video-sample'&&Number.isInteger(m.coverage)?` · ${m.coverage}/${m.total} 条作品`:'';
    return `<div class="traffic-metrics">${metrics.map(m=>`<div class="metric"><span class="k">${esc(labels[m.key]||m.key)}</span><strong>${m.precision==='lower-bound'?'≥ ':['approximate','rounded'].includes(m.precision)?'≈ ':''}${fmtNum(m.value)}</strong><small>${scope(m)}${coverage(m)}${m.stale?' · 历史数据':''}</small></div>`).join('')}</div>
      <details class="compact-help traffic-source-summary" data-ui-key="engagement:${esc(key)}"><summary>口径与更新时间</summary>${metrics.map(m=>`<p><b>${esc(labels[m.key]||m.key)}</b> · ${scope(m)} · ${esc(m.period||'当前总量')}${coverage(m)} · ${fmtTime(m.ts)}${m.stale?' · 历史数据':''}</p>`).join('')}</details>`;
  }
  return `<div class="traffic-metrics">${metrics.map(m=>`<div class="metric"><span class="k">${esc(labels[m.key]||m.key)}</span><strong>${m.precision==='lower-bound'?'≥ ':['approximate','rounded'].includes(m.precision)?'≈ ':''}${fmtNum(m.value)}</strong><small>${m.scope==='video-sample'?'作品样本合计':'账号统计'} · ${esc(m.period||'当前总量')}</small><small>${m.scope==='video-sample'&&Number.isInteger(m.coverage)?`${m.coverage}/${m.total} 条作品 · `:''}${fmtTime(m.ts)}${m.stale?' · 历史数据':''}</small></div>`).join('')}</div>`;
}
export function trafficCharts(account){
  const metrics=(account.metrics||[]).filter(m=>m.points?.length);
  const charted=new Set(metrics.map(m=>m.key));
  const placeholders=[];
  const add=(key,label)=>{if(!key||charted.has(key)||placeholders.some(x=>x.key===key))return;placeholders.push({key,label:labels[key]||label||key});};
  if(Number.isFinite(account.followers))add('followers');
  for(const m of Array.isArray(account.engagement)?account.engagement:[])if(m&&Number.isFinite(m.value))add(m.key,m.key);
  if(!metrics.length&&!placeholders.length)return '<p class="hint">所选范围暂无图表采样</p>';
  return `<div class="creator-chart-grid traffic-chart-grid">${metrics.map(m=>{
    const label=labels[m.key]||m.label,last=m.points.at(-1),unit=last.unit||(m.key==='followers'?'人':'次');
    const change=m.delta==null?'该范围内暂无可比变化':`${m.delta>0?'+':''}${m.delta} ${t(unit)} · ${t(m.key==='followers'?'粉丝净变化':'所选范围首尾变化')}`;
    return `<article class="creator-metric" data-traffic-metric="${esc(m.key)}"><h4>${esc(label)}</h4><p class="creator-change">${esc(change)}</p>
      ${chartPreview(m.points,label,`data-traffic-chart="${esc(m.key)}" data-traffic-account="${esc(account.id)}"`,{unit})}
      <p class="hint">${esc(last.scope==='video-sample'?'作品样本合计':'账户统计')} · ${esc(last.period||'当前总量')}${Number.isInteger(last.coverage)?` · ${last.coverage}/${last.total} 条作品`:''}</p>
      <p class="hint">${esc(m.note||'数据以各指标采集时间为准')}</p></article>`;
  }).join('')}${placeholders.map(m=>`<article class="creator-metric" data-traffic-metric="${esc(m.key)}" data-traffic-chart-empty><h4>${esc(m.label)}</h4><p class="creator-change">暂无历史采样</p><p class="hint">当前卡片值已显示，但所选范围内没有可用的历史采样点。</p></article>`).join('')}</div>`;
}
const videoMetricLabels={views:'播放',likes:'赞',saves:'藏',follows:'涨粉',shares:'转',comments:'评',coins:'币'};
/**
 * 单条视频效率回报：逐条作品给读数与本日增减。
 * 取代账号卡原先那排「账号终身累计」——那个口径官方自己就声明
 * 「不等同本期视频点赞 / 不等同新增关注」，放在最显眼处只会误导。
 */
export function videoEfficiencyView(videos=[],{limit=3,key=''}={}) {
  const list=(videos||[]).slice(0,limit).filter(v=>v&&v.metrics&&Object.keys(v.metrics).length);
  if(!list.length)return '';
  const delta=d=>d==null?'':`<b class="${d>0?'up':d<0?'down':''}">${d>0?'+':''}${fmtNum(d)}</b>`;
  const rows=list.map(v=>{
    const cells=['views','likes','saves','follows','shares'].filter(k=>v.metrics[k]).slice(0,4).map(k=>{
      const m=v.metrics[k];
      return `<span class="ve-m"><i>${t(videoMetricLabels[k]||k)}</i>${m.precision==='lower-bound'?'≥':''}${fmtNum(m.value)}${delta(m.todayDelta!=null?m.todayDelta:m.lastDelta)}</span>`;
    }).join('');
    // 标题是平台外部内容，须标 translate="no"，否则英文界面会把它当界面文案去查表。
    return `<div class="ve-row"><span class="ve-title" translate="no" title="${esc(v.title)}">${esc(v.title)}</span>${cells}</div>`;
  }).join('');
  // 读数必须能查到采集时间，否则「本日增减」无法判断时效。
  const source=list.map(v=>`<p><b translate="no">${esc(v.title)}</b> · ${Number.isInteger(v.samples)?`${v.samples} ${t('次采样')} · `:''}${fmtTime(v.capturedAt)}</p>`).join('');
  return `<div class="video-efficiency"><div class="ve-head">${t('最近作品 · 单条效率')}</div>${rows}
    <details class="compact-help traffic-source-summary" data-ui-key="video-source:${esc(key)}"><summary>${t('口径与更新时间')}</summary>${source}</details></div>`;
}
const chartIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16M7 15l4-4 3 2 5-6"/></svg>';
const downloadIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-4-4 4 4 4-4M5 20h14"/></svg>';
export function trafficButton(scope,id){return `<span class="traffic-action-pair"><button class="mini-btn traffic-icon-btn" data-traffic-action="charts" data-traffic-scope="${scope}" data-traffic-id="${esc(id)}" aria-label="数据图表">${chartIcon}<span>数据图表</span></button><button class="mini-btn traffic-icon-btn" data-traffic-action="export" data-traffic-scope="${scope}" data-traffic-id="${esc(id)}" aria-label="图表下载">${downloadIcon}<span>图表下载</span></button></span>`;}
const trafficCache=new Map(),trafficCacheMs=15000;
let chartRuntimeWarmScheduled=false;
const idleTrafficWarm=new Set();
const trafficQuery=(scope,id,hours=168)=>new URLSearchParams({scope,id,hours:String(hours)}).toString();
function readTraffic(scope,id,hours=168,{force=false}={}){
  const query=trafficQuery(scope,id,hours),cached=trafficCache.get(query),now=Date.now();
  if(!force&&cached?.report&&now-cached.at<trafficCacheMs)return Promise.resolve(cached.report);
  if(!force&&cached?.promise)return cached.promise;
  const entry={at:now};
  entry.promise=api('/api/traffic?'+query).then(report=>{if(trafficCache.get(query)===entry)trafficCache.set(query,{report,at:Date.now()});return report;},error=>{if(trafficCache.get(query)===entry)trafficCache.delete(query);throw error;});
  trafficCache.set(query,entry);return entry.promise;
}
export function clearTrafficCache(){trafficCache.clear();}
function trafficCollectionSummary(account,report){
  const sourceTime=account.capturedAt?fmtTime(account.capturedAt):'尚未读取';
  const videos=availabilityAvailable(account,'videos')&&Array.isArray(account.videos)
    ?`<span data-traffic-videos-count>已采集 ${account.videos.length} 条作品</span>`
    :availabilityAvailable(account,'videos')
      ?'<div class="desc availability-notice" role="status" data-availability-key="videos" data-availability-state="invalid" data-availability-read="false">作品尚未读取 · 返回数据不完整</div>'
      :availabilityNotice(account,'videos','作品');
  const history=availabilityAvailable(account,'history')&&Array.isArray(account.history)
    ?`<span data-traffic-history-count>${account.history.length} 条监测记录</span>`
    :availabilityAvailable(account,'history')
      ?'<div class="desc availability-notice" role="status" data-availability-key="history" data-availability-state="invalid" data-availability-read="false">监测历史尚未读取 · 返回数据不完整</div>'
      :availabilityNotice(account,'history','监测历史');
  return `<div class="traffic-collection-summary">${videos}${history}<p class="hint" data-traffic-source-time>来源时间 ${esc(sourceTime)}${report.generatedAt?` · 响应生成于 ${fmtTime(report.generatedAt)}`:''}</p></div>`;
}
function warmTraffic(scope,id){void readTraffic(scope,id).catch(()=>{});void warmInteractiveTrend().catch(()=>{});}
const boundTraffic=new WeakSet();
export function bindTraffic(root=document,{warm=true}={}){
  if(warm&&!chartRuntimeWarmScheduled){
    chartRuntimeWarmScheduled=true;
    const warm=()=>void warmInteractiveTrend().catch(()=>{chartRuntimeWarmScheduled=false;});
    if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,0);
  }
  const buttons=[...root.querySelectorAll('[data-traffic-scope][data-traffic-action]')];
  // Mouse movement must remain presentation-only. Preload at most the first
  // visible chart as soon as its page is rendered. Waiting for another idle
  // slot made the first chart open slowly on busy MCN dashboards.
  const first=warm&&buttons.find(button=>button.dataset.trafficAction==='charts');
  if(first){const key=first.dataset.trafficScope+':'+first.dataset.trafficId;if(!idleTrafficWarm.has(key)){idleTrafficWarm.add(key);setTimeout(()=>warmTraffic(first.dataset.trafficScope,first.dataset.trafficId),0);}}
  buttons.forEach(button=>{
    if(boundTraffic.has(button))return;
    boundTraffic.add(button);
    button.addEventListener('click',()=>openTraffic(button.dataset.trafficScope,button.dataset.trafficId,{mode:button.dataset.trafficAction}));
  });
}
export async function openTraffic(scope,id,{mode='charts'}={}) {
  const previous=document.querySelector('#traffic-dialog');if(previous){previous.close();previous.remove();}
  const dialog=document.createElement('dialog');dialog.id='traffic-dialog';dialog.className='traffic-dialog';
  const charts=mode!=='export';
  dialog.innerHTML=charts
    ?`<div class="acc-top"><h3>数据图表</h3><button class="mini-btn" data-close>关闭</button></div><div class="traffic-options"><label>时间范围 <select data-hours><option value="24">24 小时</option><option value="168" selected>7 天</option><option value="720">30 天</option></select></label><button class="mini-btn" data-refresh>同步作品数据</button></div><p class="hint">累计计数不等于期间新增流量；作品样本不代表全账号。点击图表后直接进入交互缩放。</p><div data-results aria-live="polite">正在读取…</div><p data-message role="status"></p>`
    :`<div class="acc-top"><h3>图表下载</h3><button class="mini-btn" data-close>关闭</button></div><p class="hint">选择时间范围和文件格式，下载包含指标、图表、口径与采集时间的账号详情。</p><form class="traffic-options"><label>时间范围 <select data-hours><option value="24">24 小时</option><option value="168" selected>7 天</option><option value="720">30 天</option></select></label><label>导出格式 <select data-format><option value="html">HTML</option><option value="pdf">PDF</option><option value="docx">Word (.docx)</option><option value="xlsx">Excel (.xlsx)</option></select></label><button class="btn primary" type="submit">下载图表与数据</button></form><p data-message role="status"></p>`;
  document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  let timer,sequence=0,currentReport,controller,loadedKey='',exporting=false;
  const exportButton=dialog.querySelector('[type=submit]');
  dialog.addEventListener('close',()=>{clearTimeout(timer);sequence++;controller?.abort();dialog.remove();},{once:true});
  const params=()=>({scope,id,hours:dialog.querySelector('[data-hours]').value});
  const message=text=>{dialog.querySelector('[data-message]').textContent=t(text);};
  if(!charts){
    dialog.querySelector('form').onsubmit=async event=>{event.preventDefault();if(exporting)return;exporting=true;exportButton.disabled=true;message('正在生成导出文件…');try{
      const file=await api('/api/traffic/export',{method:'POST',body:JSON.stringify({...params(),format:dialog.querySelector('[data-format]').value,language:getLanguage()})});
      if(!dialog.open)return;const anchor=document.createElement('a');anchor.href=file.url;if(!isNativeClient)anchor.download=file.filename;anchor.referrerPolicy='no-referrer';document.body.append(anchor);anchor.click();anchor.remove();message('文件已生成，请保存下载文件');
    }catch(e){if(dialog.open)message(e.message);}finally{exporting=false;if(dialog.open)exportButton.disabled=false;}};
    return;
  }
  dialog.querySelector('[data-results]').addEventListener('click',event=>{
    const button=event.target.closest('[data-traffic-chart]');if(!button)return;
    const account=currentReport?.accounts.find(a=>a.id===button.dataset.trafficAccount);
    const metric=account?.metrics.find(m=>m.key===button.dataset.trafficChart);if(!metric)return;
    openTrendChart(metric.points,labels[metric.key]||metric.label,{accountName:account.name,
      unit:metric.latest?.unit||(metric.key==='followers'?'人':'次'),note:metric.note,trigger:button});
  });
  const results=dialog.querySelector('[data-results]');
  results.addEventListener('click',event=>{if(event.target.closest('[data-traffic-retry]'))void load({force:true});});
  const load=async({force=false}={})=>{const seq=++sequence;clearTimeout(timer);controller?.abort();controller=new AbortController();
    const query=new URLSearchParams(params()).toString();currentReport=null;results.setAttribute('aria-busy','true');
    if(query!==loadedKey)results.textContent=t('正在读取…');
    try{
    const values=params(),report=await readTraffic(values.scope,values.id,values.hours,{force});if(seq!==sequence||!dialog.open)return;
    currentReport=report;
    loadedKey=query;message('');
    dialog.querySelector('[data-results]').innerHTML=report.accounts.map(a=>{const engagement=Array.isArray(a.engagement)?a.engagement:[];return `<section class="section"><h4 translate="no">${esc(a.name)} · ${esc(a.platform)}</h4>${engagementView([...(Number.isFinite(a.followers)?[{key:'followers',value:a.followers,precision:a.quality?.followers?.precision,scope:'account',period:'粉丝总数',ts:a.quality?.followers?.updatedAt||a.capturedAt,stale:a.quality?.followers?.cached||a.quality?.followers?.stale}]:[]),...engagement])}${!engagement.length?'<p class="hint">暂无可用互动指标</p>':''}<p class="hint">${esc(a.warning||'数据以各指标采集时间为准')}</p>${trafficCollectionSummary(a,report)}${trafficCharts(a)}</section>`;}).join('');
    if(report.accounts.some(a=>a.collecting))timer=setTimeout(()=>load({force:true}),3000);
  }catch(e){if(seq!==sequence||!dialog.open)return;loadedKey='';currentReport=null;message(e.message);results.innerHTML='<p class="hint">没有读到这个时间段的数据。已有数据没有改变，请稍后重试。</p><button class="mini-btn" data-traffic-retry>重新读取访问数据</button>';
  }finally{if(seq===sequence&&dialog.open)results.setAttribute('aria-busy','false');}};
  dialog.querySelector('[data-hours]').onchange=()=>{clearTimeout(timer);void load();};
  dialog.querySelector('[data-refresh]').onclick=async event=>{event.currentTarget.disabled=true;try{const result=await api('/api/traffic/refresh',{method:'POST',body:JSON.stringify(params())});message(result.accounts.some(a=>a.started)?'正在同步，完成后显示真实结果':result.accounts.some(a=>a.blocked)?'登录或验证尚未完成，请先在电脑端处理':'本轮已同步，十五分钟后可再次采集');clearTrafficCache();await load({force:true});}catch(e){message(e.message);}finally{if(dialog.open)dialog.querySelector('[data-refresh]').disabled=false;}};
  await load();
}
