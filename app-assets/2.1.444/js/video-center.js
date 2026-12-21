import {api} from './api.js';
import {esc,fmtNum,fmtTime,toast} from './util.js';
import {platOf,S} from './state.js';
import {t,getLanguage} from './ui-preferences.js';
import {chartPreview,openTrendChart} from './trend-chart.js';
import {createVideoSyncController,videoSyncText} from './video-sync.js';
import {availabilityAvailable,availabilityNotice} from './availability.js';

let state={status:'idle',data:null,error:'',refreshError:'',message:''},requestId=0,selectedAccount='',selectedVideo='';
let syncRender=()=>{},syncUnauthorized=false,syncMessageKey='';
// 采集失败时必须把「该你本人授权/验证」和「稍后重试」分开：前者重试一万次也不会成功。
// 短路路径（如小红书无凭据）写入 status=authorization-required 且保留旧数据，
// 原先一律落到 failed 文案「请稍后重试」，等于让人一直重试一件不可能成的事。
const NEED_HUMAN_COLLECTION_STATES=['authorization-required','verification-required','rate-limited'];
export function syncMessageKeyFor(result){
  const state=result?.state,status=result?.collection?.status;
  if(['complete','failed'].includes(state)&&NEED_HUMAN_COLLECTION_STATES.includes(status))return status;
  return state==='complete'&&result?.collection?.count===0?'empty':state;
}
const videoSync=createVideoSyncController({
  read:(id,options)=>{if(S.tab!=='videos'){videoSync.cancel();throw new DOMException('View changed','AbortError');}return api('/api/traffic?scope=account&id='+encodeURIComponent(id)+'&hours=24&statusOnly=1',options);},
  start:async(id,options)=>{const response=await api('/api/traffic/refresh',{...options,method:'POST',body:JSON.stringify({scope:'account',id,hours:168})});return response.accounts?.find(row=>row.id===id)||{};},
  update:result=>{if(S.tab!=='videos'||selectedAccount!==result.id||syncUnauthorized)return;syncMessageKey=syncMessageKeyFor(result);state.message=videoSyncText(syncMessageKey,getLanguage());syncRender();if(['complete','failed'].includes(result.state))void loadVideoCenter(syncRender,{force:true});},
  onAuthRequired:()=>{syncUnauthorized=true;requestId++;state={...state,status:'error',error:videoSyncText('unauthorized',getLanguage())};if(S.tab==='videos')syncRender();}
});
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>videoSync.cancel());
const levels={strong:'强',balanced:'中等',weak:'偏弱',insufficient:'证据不足'};
const confidenceLevels={high:'高',medium:'中',low:'低',none:'无'};
const commentGroups={question:'提问',troubleshooting:'使用障碍',assistance:'求协助',pricing:'询价',feedback:'使用反馈',command:'领取资料口令',discussion:'普通讨论',promotion:'推广信息'};
const precision=value=>value==='lower-bound'?'≥ ':['approximate','rounded'].includes(value)?'≈ ':'';
const displayUnit=value=>{if(!value)return '';const output=t(value);return /^[A-Za-z]/.test(output)?' '+output:output;};

// A failed refresh must not hide the last verified dataset. Keep it readable,
// while explicitly marking that the latest update did not complete.
export function videoCenterRefreshFailure(current,error){
  const message=error?.message||'视频数据更新失败';
  if(current?.data)return {...current,status:'ready',error:'',refreshError:message};
  return {...current,status:'error',error:message,refreshError:''};
}
const refreshWarning=retry=>state.refreshError?`<div class="availability-notice" role="status" data-video-refresh-warning><b>${t('本次更新失败，仍显示上次数据。')}</b><span>${esc(state.refreshError)}</span><button class="mini-btn" ${retry}>${t('重新读取')}</button></div>`:'';

function selectCurrent(){
  const accounts=(state.data?.accounts||[]).filter(account=>account.role!=='benchmark');
  if(!accounts.some(account=>account.id===selectedAccount))selectedAccount=accounts.find(account=>Array.isArray(account.videos)&&account.videos.length)?.id||accounts[0]?.id||'';
  const account=accounts.find(row=>row.id===selectedAccount);
  const videos=Array.isArray(account?.videos)?account.videos:[];
  if(!videos.some(video=>video.id===selectedVideo))selectedVideo=videos[0]?.id||'';
  return {accounts,account,video:videos.find(row=>row.id===selectedVideo)||null,videos};
}

const accountVideoAvailability=account=>account?.availability?.videos?account:state.data;
function videoAvailabilityView(account){
  const contract=accountVideoAvailability(account);
  if(availabilityAvailable(contract,'videos')&&Array.isArray(account?.videos))return '';
  const notice=availabilityAvailable(contract,'videos')
    ?`<div class="desc availability-notice" role="status" data-availability-key="videos" data-availability-state="invalid" data-availability-read="false">${t('作品尚未读取')} · ${t('返回数据不完整')}</div>`
    :availabilityNotice(contract,'videos',t('作品'));
  const source=account?.collection?.checkedAt?`${t('来源时间')} ${fmtTime(account.collection.checkedAt)}`:t('来源时间尚未读取');
  return `${notice}<p class="hint" data-video-source-time>${esc(source)}</p>`;
}

function scoreLevel(level){return levels[level]||levels.insufficient;}
function formatMetric(metric){return `${precision(metric.precision)}${fmtNum(metric.value)}${displayUnit(metric.unit)}`;}

function crossPlatformView(account,video){
  const cross=state.data?.crossPlatform,key=cross?.byVideo?.[`${account.id}:${video.id}`],group=cross?.groups?.find(row=>row.id===key);
  if(!group)return `<section class="section cross-platform-analysis"><div class="section-title"><h3>${t('跨平台表现与适配度')}</h3><p>${t('同一 IP 在两个以上平台发布相同标题或保存同内容标识后，这里会比较各平台相对自身常态的表现。')}</p></div><div class="empty">${t('当前视频尚未识别到其他平台的同内容版本')}</div></section>`;
  const rows=group.platforms.map(row=>`<article class="platform-fit-card ${esc(row.adaptation.level)}">
    <header><div><b>${esc(t(platOf(row.platform).label))}</b><span translate="no">${esc(row.accountName)}</span></div><strong>${Number.isFinite(row.adaptation.score)?row.adaptation.score:'—'}<small>/100</small></strong></header>
    <p class="platform-fit-confidence">${t('平台适配度')} · ${t(row.adaptation.confidence==='high'?'高可信':row.adaptation.confidence==='medium'?'中可信':'低可信')} · ${row.adaptation.coverage}/${row.adaptation.total} ${t('项可比')}</p>
    <div class="platform-fit-dimensions">${row.adaptation.dimensions.map(dimension=>`<div class="${esc(dimension.level)}"><span>${esc(t(dimension.label))}</span><b>${dimension.available?dimension.score:'—'}</b>${dimension.evidence?.[0]?`<small>${esc(t(dimension.evidence[0].metric))} ${fmtNum(dimension.evidence[0].value)}${displayUnit(dimension.evidence[0].unit)}</small>`:`<small>${t('暂无可比数据')}</small>`}</div>`).join('')}</div>
    ${row.url?`<a href="${esc(row.url)}" target="_blank" rel="noopener noreferrer">${t('查看该平台版本')}</a>`:''}
  </article>`).join('');
  return `<section class="section cross-platform-analysis" data-cross-platform><div class="section-title"><h3>${t('跨平台表现与适配度')}</h3><p>${t('适配度按每个平台相对该账号自身作品常态计算，避免直接拿不同体量账号的播放绝对值比较。')}</p></div>
    <div class="cross-platform-diagnosis ${esc(group.diagnosis.kind)}"><b>${esc(t(group.diagnosis.label))}</b><p>${esc(t(group.diagnosis.reason))}</p><small>${t('匹配依据')} · ${esc(t(group.matchBasis))}</small></div>
    <div class="platform-fit-grid">${rows}</div></section>`;
}

function interactionBasisNote(bases, summary=false){
  if(!bases.length)return '';
  const {window:sampleWindow,stat_time,dedup_rule,metric_id}=bases[0];
  const hour=sampleWindow.nominal_hours;
  const scope=hour===24?t('发布后 24 小时附近样本'):hour===168?t('发布后 7 天附近样本'):t('最新作品样本');
  const date=stat_time?new Date(stat_time):null;
  const time=date&&Number.isFinite(date.getTime())
    ?`<time datetime="${date.toISOString()}">${esc(date.toLocaleString(getLanguage()))}</time>`
    :esc(t('采样时间未记录'));
  const rule=dedup_rule==='sum-of-platform-counts'
    ?t(metric_id==='interactionRate'?'同一样本互动分项相加，再除以播放量；未对互动人数去重':'同一样本互动分项相加，未对互动人数去重')
    :t('平台提供的读数，平台未给出去重规则');
  const sources=[...new Set(bases.flatMap(basis=>basis.source.map(source=>source.label)))].map(source=>esc(t(source))).join(' / ');
  return `<p class="hint" data-interaction-basis="${summary?'latest':'stage'}" data-metric-id="${esc(bases.map(basis=>basis.metric_id).join(' '))}" data-sample-window="${esc(sampleWindow.kind)}" data-dedup-rule="${esc(dedup_rule)}">${esc(t(summary?'顶部互动':'互动口径'))} · ${esc(scope)} · ${time} · ${sources} · ${esc(rule)}</p>`;
}

function stageCard(stage){
  const value=Number.isFinite(stage.value)?`<p class="video-stage-value"><b>${precision(stage.precision)}${fmtNum(stage.value)}${displayUnit(stage.unit)}</b><span>${esc(t(stage.metric||''))}</span></p>`:'';
  const rank=stage.comparable?`<p class="video-stage-rank">${t('同账号可比作品')} · ${t(stage.basis)} · ${t('高于')} ${stage.lower}/${stage.sampleCount}</p>`:'';
  const evidence=stage.evidence?.length?`<div class="video-stage-evidence"><b>${t('可用指标')} ${stage.evidence.length}</b><div>${stage.evidence.map(item=>`<span><i>${esc(t(item.label))}</i><strong>${precision(item.precision)}${fmtNum(item.value)}${displayUnit(item.unit)}</strong></span>`).join('')}</div></div>`:'';
  const sources=stage.sources?.length?`<p class="video-stage-source">${t('数据来源')} · ${stage.sources.map(source=>esc(t(source))).join(' / ')}</p>`:'';
  const comments=stage.comments?.sampleCount?`<div class="video-comment-insight"><b>${t('评论样本')} ${stage.comments.sampleCount}</b><p>${stage.comments.groups.map(group=>`${esc(t(commentGroups[group.key]||group.key))} ${group.count}`).join(' · ')}</p></div>`:'';
  return `<article class="video-stage ${esc(stage.level)}" data-video-stage="${esc(stage.key)}">
    <header><span>${esc(t(stage.label))}</span><strong>${esc(t(levels[stage.level]||levels.insufficient))}</strong></header>
    <p class="video-stage-confidence">${t('证据可信度')} · ${t(confidenceLevels[stage.confidence]||confidenceLevels.none)}</p>
    ${value}${stage.metricBasis?interactionBasisNote([stage.metricBasis]):''}${rank}${evidence}${comments}${sources}<p class="video-stage-reason">${esc(t(stage.reason))}</p>
    <div class="video-stage-action"><b>${t('下一条怎么改')}</b><p>${esc(t(stage.action))}</p></div>
  </article>`;
}

function funnelOverview(video){
  return `<nav class="video-funnel-overview" aria-label="${t('六阶段视频漏斗')}">${video.stages.map((stage,index)=>`<button type="button" class="${stage.key===video.nextFocus?'focus ':''}${esc(stage.level)}" data-video-stage-jump="${esc(stage.key)}"><small>${index+1}</small><span>${esc(t(stage.label))}</span><b>${esc(t(levels[stage.level]||levels.insufficient))}</b></button>`).join('')}</nav>`;
}

function metricCharts(video){
  // 2026-12-02 SZ：图表数据源 = video.series（仓库回填），回退 metrics[*].points。
  const metricsPoints=Object.fromEntries((video.metrics||[]).map(m=>[m.key,Array.isArray(m.points)?m.points:[]]));
  const source={...metricsPoints,...Object.fromEntries(Object.entries(video.series||{}).filter(([,pts])=>Array.isArray(pts)&&pts.length))};
  const charts=Object.entries(source).filter(([,points])=>Array.isArray(points)&&points.length);
  if(!charts.length)return `<p class="hint">${t('这条视频尚无可绘制的历史采样')}</p>`;
  const labels=Object.fromEntries((video.metrics||[]).map(metric=>[metric.key,metric.label]));
  return `<div class="creator-chart-grid video-center-charts">${charts.map(([key,points])=>{
    // 2026-12-02 SZ：图表标题漏了 t()，且上游可能传大写 VIEWS —— 先归一成中文键再翻译。
    const CHART_LABELS={views:'播放',likes:'点赞',saves:'收藏',shares:'转发',comments:'评论',coins:'投币',danmaku:'弹幕',publishedAt:'发布时间',published:'发布时间'};
    const rawLabel=String(labels[key]||key||'');
    const label=t(CHART_LABELS[rawLabel.toLowerCase()]||CHART_LABELS[String(key).toLowerCase()]||rawLabel),unit=points.at(-1)?.unit||'';
    return `<article class="creator-metric"><h4>${esc(t(label))}</h4><p class="creator-change">${t('当前读数')} ${precision(points.at(-1).precision)}${fmtNum(points.at(-1).value)}${displayUnit(unit)}</p>
      ${chartPreview(points,label,`data-video-trend="${esc(key)}"`,{unit})}</article>`;
  }).join('')}</div>`;
}


const watchedProfile=account=>account?.viewProfile==='watched_creator'&&account.identityProofAvailable===true;
const profileLabel=account=>watchedProfile(account)?'监视':platOf(account.platform).label;

// 2026-12-02 SZ：指标图标（内联 SVG，16×16，currentColor，不依赖外部图标库/字体）。
const METRIC_ICONS={
  views:'<path d="M4 3.5v9l8-4.5z"/>',
  likes:'<path d="M8 13s-5-3.2-5-6.3A2.7 2.7 0 0 1 8 4.6a2.7 2.7 0 0 1 5 2.1C13 9.8 8 13 8 13z"/>',
  saves:'<path d="M4.5 3h7v10l-3.5-2.4L4.5 13z"/>',
  shares:'<path d="M3 8h8M8 5l3 3-3 3M13 3v10"/>',
  comments:'<path d="M3 4h10v6H7l-4 3z"/>',
  coins:'<circle cx="8" cy="8" r="5"/><path d="M8 5.5v5M6.5 7h3"/>',
  danmaku:'<path d="M2.5 5h11v5h-7l-3 2.5z"/><path d="M5 7h6"/>',
  published:'<circle cx="8" cy="8" r="5"/><path d="M8 5v3l2 1.5"/>',
  followers:'<circle cx="8" cy="5.5" r="2.2"/><path d="M4 13c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5"/>',
  delta:'<path d="M8 3v10M5 6l3-3 3 3"/>',
};
const iconOf=(key)=>{const body=METRIC_ICONS[key]||'';return body?`<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">${body}</svg>`:'';};
const iconKey=(metric)=>{
  const raw=String(metric?.key||metric?.label||'').toLowerCase();
  if(raw.includes('view')||raw.includes('play')||raw.includes('播放')||raw.includes('阅读'))return 'views';
  if(raw.includes('like')||raw.includes('赞'))return 'likes';
  if(raw.includes('save')||raw.includes('collect')||raw.includes('收藏'))return 'saves';
  if(raw.includes('share')||raw.includes('forward')||raw.includes('转发'))return 'shares';
  if(raw.includes('comment')||raw.includes('评论'))return 'comments';
  if(raw.includes('coin')||raw.includes('投币'))return 'coins';
  if(raw.includes('danmaku')||raw.includes('弹幕'))return 'danmaku';
  if(raw.includes('publish')||raw.includes('time')||raw.includes('发布'))return 'published';
  if(raw.includes('follower')||raw.includes('粉丝'))return 'followers';
  if(raw.includes('delta')||raw.includes('变化'))return 'delta';
  return '';
};

function basicRows(metrics,availableFields,blockedFields){
  const allowed=new Set(Array.isArray(availableFields)?availableFields:[]),blocked=new Set((blockedFields||[]).map(row=>row.field));
  return (metrics||[]).filter(metric=>allowed.has(metric.key)&&!blocked.has(metric.key)&&typeof metric.value==='number'&&Number.isFinite(metric.value)
    &&(metric.format!=='datetime'||metric.value>0)).map(metric=>`<div class="metric" data-video-basic-field="${esc(metric.key)}"><span class="mi">${iconOf(iconKey(metric))}<em>${esc(t(metric.label))}</em></span><strong>${metric.format==='datetime'?esc(fmtTime(metric.value)):precision(metric.precision)+fmtNum(metric.value)+displayUnit(metric.unit)}</strong>${metric.stale?`<small>${t('已保存读数')}</small>`:''}</div>`).join('');
}
function basicVideoCenter({accounts,account,video,videos}){
  const options=accounts.map(row=>`<option value="${esc(row.id)}" ${row.id===selectedAccount?'selected':''} translate="no">[${t(profileLabel(row))}] ${esc(row.name)}</option>`).join('');
  const videoOptions=videos.map(row=>`<option value="${esc(row.id)}" ${row.id===selectedVideo?'selected':''} translate="no">${esc(row.title)}</option>`).join('');
  const notes=[...new Map((account?.blockedFields||[]).filter(row=>row.reason&&row.message).map(row=>[row.reason,row])).values()];
  // 2026-12-02 SZ：metrics 的 value 常为 0，真实读数在 series（仓库回填）——先把 series 末点回填进 metrics。
  const hydrate=(video)=>{if(!video||!video.series)return video;
    for(const metric of video.metrics||[]){const pts=video.series[metric.key];
      if(Array.isArray(pts)&&pts.length&&(!Number.isFinite(metric.value)||metric.value===0)){
        const last=pts.at(-1);if(Number.isFinite(last?.value)){metric.value=last.value;if(last.precision)metric.precision=last.precision;}}}
    return video;};
  if(video)hydrate(video);
  const accountRows=basicRows(account?.accountMetrics,account?.availableFields,account?.blockedFields)
    + (Number.isFinite(account?.followers)?`<div class="metric" data-video-basic-field="followers"><span class="mi">${iconOf('followers')}<em>${t('粉丝')}</em></span><strong>${fmtNum(account.followers)}</strong></div>`:'')
    + (Number.isFinite(account?.followerDelta)?`<div class="metric" data-video-basic-field="followerDelta"><span class="mi">${iconOf('delta')}<em>${t('粉丝变化')}</em></span><strong>${account.followerDelta>=0?'+':''}${fmtNum(account.followerDelta)}</strong></div>`:'');
  const videoRows=video?basicRows(video.metrics,video.availableFields||account?.availableFields,video.blockedFields||account?.blockedFields):'';
  return `<section class="section video-center-head" data-video-view-profile="basic"><div class="page-heading"><div><p class="eyebrow">${t('单条视频数据分析')}</p><h2>${t('视频数据中心')} <span class="badge" data-video-profile-badge style="--sc:${platOf(account.platform).color}">${esc(t(platOf(account.platform).label))}</span></h2><p>${t('仅显示已采到的基础读数；创作者后台指标另行说明。')}</p></div><button class="mini-btn" data-video-reload>${t('读取已保存数据')}</button></div>
    ${state.refreshError?`<div class="availability-notice" role="status"><span>${t('本次更新未完成，仍显示已保存的基础数据。')}</span><button class="mini-btn" data-video-refresh-retry>${t('重新读取')}</button></div>`:''}
    <div class="video-center-selectors"><label>${t('账号')}<select data-video-account>${options}</select></label><label>${t('视频')}<select data-video-select ${videoOptions?'':'disabled'}>${videoOptions||`<option>${t('尚无已读取作品')}</option>`}</select></label><button class="btn primary" data-video-sync ${syncUnauthorized||videoSync.activeId||(!videoOptions&&!['youtube','tiktok'].includes(account?.platform))?'disabled':''}>${t('同步视频数据')}</button></div>
    <p class="hint">${esc(t(platOf(account.platform).label))} · <span translate="no">${esc(account.name)}</span> · ${t('基础视图')}</p>
    ${accountRows?`<div class="video-metric-strip">${accountRows}</div>`:''}
    ${notes.map(row=>`<p class="hint" data-video-blocked-note data-blocked-reason="${esc(row.reason)}">${esc(t(row.message))}</p>`).join('')}</section>
    ${video?`<section class="section video-analysis" data-video-id="${esc(video.id)}"><h3 translate="no">${esc(video.title)}</h3>${videoRows?`<div class="video-metric-strip">${videoRows}</div>`:`<p class="hint">${t('该作品尚无已采到的基础指标')}</p>`}${video.url?`<a class="mini-btn" href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">${t('查看原视频')}</a>`:''}</section>`:`<section class="section"><p class="hint">${t('作品数据尚未读取；当前空列表不表示没有作品。')}</p></section>`}
    ${video?metricCharts(video):''}
  `;
}

export function viewVideoCenter(){
  if(state.status==='idle'||state.status==='loading')return `<section class="section video-center"><div class="page-heading"><div><p class="eyebrow">${t('单条视频数据分析')}</p><h2>${t('视频数据中心')}</h2></div></div><div class="ops-loading">${t('正在读取视频数据…')}</div></section>`;
  if(state.status==='error')return `<section class="section video-center"><div class="page-heading"><div><p class="eyebrow">${t('单条视频数据分析')}</p><h2>${t('视频数据中心')}</h2></div></div><p class="hint">${esc(t(state.error))}</p><button class="btn primary" data-video-retry>${t('重新读取')}</button></section>`;
  const {accounts,account,video,videos}=selectCurrent();
  if(!accounts.length)return `<section class="section video-center"><div class="page-heading"><div><p class="eyebrow">${t('单条视频数据分析')}</p><h2>${t('视频数据中心')}</h2></div></div>${refreshWarning('data-video-reload')}<div class="empty">${t('添加运营中账号并成功同步作品后，这里会显示单条视频分析。')}</div></section>`;
  if(!watchedProfile(account))return basicVideoCenter({accounts,account,video,videos});
  const accountOptions=accounts.map(row=>`<option value="${esc(row.id)}" ${row.id===selectedAccount?'selected':''} translate="no">[${t(profileLabel(row))}] ${esc(row.name)}</option>`).join('');
  const videosAvailable=availabilityAvailable(accountVideoAvailability(account),'videos')&&Array.isArray(account?.videos);
  const videoOptions=videos.map(row=>`<option value="${esc(row.id)}" ${row.id===selectedVideo?'selected':''} translate="no">${esc(row.title)}</option>`).join('');
  const unavailableVideos=videoAvailabilityView(account);
  const emptyOption=videosAvailable?t('暂无已采集作品'):t('作品尚未读取');
  const displayMessage=syncMessageKey?videoSyncText(syncMessageKey,getLanguage()):state.message;
  const header=`<section class="section video-center-head"><div class="page-heading"><div><p class="eyebrow">${t('单条视频数据分析')}</p><h2>${t('视频数据中心')} <span class="badge live" data-video-profile-badge>${t('监视')}</span></h2><p>${t('用同账号真实作品定位触达、首屏留存、持续观看、互动、转粉和后续价值；缺少的平台指标不会被推算。')}</p></div><button class="mini-btn" data-video-reload>${t('读取已保存数据')}</button></div>${refreshWarning('data-video-refresh-retry')}
    <div class="video-center-selectors"><label>${t('账号')}<select data-video-account>${accountOptions}</select></label><label>${t('视频')}<select data-video-select ${videoOptions?'':'disabled'}>${videoOptions||`<option>${emptyOption}</option>`}</select></label><button class="btn primary" data-video-sync ${syncUnauthorized||videoSync.activeId||(!videoOptions&&!['youtube','tiktok'].includes(account?.platform))?'disabled':''}>${t('同步视频数据')}</button></div>
    <p class="hint">${esc(t(platOf(account.platform).label))} · <span translate="no">${esc(account.name)}</span>${account.collection?.checkedAt?` · ${t('最近同步')} ${fmtTime(account.collection.checkedAt)}`:''}</p>${unavailableVideos}${displayMessage?`<p class="video-center-message" role="status">${esc(t(displayMessage))}</p>`:''}</section>`;
  if(!video)return header+`<section class="section"><div class="empty">${videosAvailable?t('这个账号还没有可分析的作品；同步成功后会自动显示。'):t('作品数据尚未读取；当前空列表不表示没有作品。')}</div></section>`;
  const metricRows=video.metrics.length?video.metrics.map(metric=>`<div class="metric"><span>${esc(t(metric.label))}</span><strong>${precision(metric.precision)}${fmtNum(metric.value)}${displayUnit(metric.unit)}</strong></div>`).join(''):`<p class="hint">${t('平台尚未提供可用的单条指标')}</p>`;
  const interactionNote=interactionBasisNote(video.metrics.flatMap(metric=>metric.metricBasis?[metric.metricBasis]:[]),true);
  return header+`<section class="section video-analysis" data-video-id="${esc(video.id)}"><div class="video-analysis-title"><div><p class="eyebrow">${t('当前视频')}</p><h3 translate="no">${esc(video.title)}</h3><p class="hint">${video.publishedAt?`${t('发布于')} ${fmtTime(video.publishedAt)} · `:''}${t('采集于')} ${fmtTime(video.capturedAt)}</p></div>${video.url?`<a class="mini-btn" href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">${t('查看原视频')}</a>`:''}</div>
    <div class="video-metric-strip">${metricRows}</div>${interactionNote}${funnelOverview(video)}<div class="video-funnel">${video.stages.map(stageCard).join('')}</div>
    <div class="video-next-focus"><b>${t('本条结论')}</b><p>${esc(t(video.summary))}</p></div></section>${crossPlatformView(account,video)}
    <section class="section"><div class="section-title"><h3>${t('单条视频数据图表')}</h3><p>${t('点击任一图表后直接进入交互缩放，可拖动底部滑块查看时间范围。')}</p></div>${metricCharts(video)}</section>`;
}

function benchmarkMetricList(metrics=[]){return metrics.length?metrics.map(metric=>`<span>${esc(t(({views:'播放',likes:'点赞',comments:'评论',saves:'收藏',shares:'转发',coins:'投币',danmaku:'弹幕'})[metric.key]||metric.key))} <b>${formatMetric(metric)}</b></span>`).join(''):`<span>${t('暂无公开互动读数')}</span>`;}
function highPerformerCard(video){
  const ratio=video.performance.ratios?.sort((a,b)=>b.ratio-a.ratio)[0];
  return `<article class="benchmark-insight-card"><header><span>${esc(t(platOf(video.platform).label))} · <i translate="no">${esc(video.accountName)}</i></span><b>${ratio?`${ratio.ratio}×`:'—'}</b></header><h4 translate="no">${esc(video.title)}</h4><p>${t('高于账号常态')} · ${ratio?`${t(({views:'播放',likes:'点赞'})[ratio.key]||ratio.key)} ${ratio.ratio}×`:'—'}</p><div class="benchmark-metrics">${benchmarkMetricList(video.metrics)}</div>${video.url?`<a href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">${t('查看公开作品')}</a>`:''}</article>`;
}
function hotspotCard(hotspot){return `<article class="benchmark-hotspot-card"><header><b translate="no">${esc(hotspot.topic)}</b><span>${hotspot.accountCount} ${t('个账号')} · ${hotspot.platformCount} ${t('个平台')}</span></header><p>${t('出现时间')} ${fmtTime(hotspot.firstAt)} · ${t('持续')} ${hotspot.durationHours}${t('小时')}</p><ol>${hotspot.videos.map(video=>`<li><span>${esc(t(platOf(video.platform).label))} · <i translate="no">${esc(video.accountName)}</i></span><b translate="no">${esc(video.title)}</b><small>${t('跟进速度')} +${video.followDelayHours}${t('小时')}</small></li>`).join('')}</ol></article>`;}
function topicProfileCard(profile){return `<article class="benchmark-topic-card"><header><b translate="no">${esc(profile.accountName)}</b><span>${esc(t(platOf(profile.platform).label))} · ${profile.videoCount} ${t('条作品')}</span></header><div class="benchmark-issue-types">${profile.issueTypes.map(row=>`<span>${esc(t(row.label))} <b>${row.count}</b></span>`).join('')||`<span>${t('暂无可分类作品')}</span>`}</div><div class="benchmark-theme-list"><b>${t('长期选题')}</b>${profile.topThemes.map(theme=>`<p><span translate="no">${esc(theme.theme)}</span><small>${theme.count} ${t('条')} · ${theme.winners} ${t('条明显高于常态')}</small></p>`).join('')||`<p>${t('暂无足够公开标题')}</p>`}</div></article>`;}
function packagingCard(video){
  const p=video.packaging||{},a=video.audience||{};const titlePatterns=p.titlePatterns||[],highFrequency=a.highFrequency||[],questions=a.questions||[],disputes=a.disputes||[],recognition=a.recognition||[],followUps=a.followUps||[];
  return `<article class="benchmark-package-card"><header><span>${esc(t(platOf(video.platform).label))} · <i translate="no">${esc(video.accountName)}</i></span>${video.url?`<a href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">${t('原作品')}</a>`:''}</header><h4 translate="no">${esc(video.title)}</h4>
    <dl><div><dt>${t('标题结构')}</dt><dd>${titlePatterns.length?titlePatterns.map(item=>esc(t(item))).join(' · '):t('未识别到明确结构')}</dd></div><div><dt>${t('封面文字')}</dt><dd>${p.coverText?`<span translate="no">${esc(p.coverText)}</span>`:t('暂无公开证据')}</dd></div><div><dt>${t('开头 3–5 秒')}</dt><dd>${p.openingText?`<span translate="no">${esc(p.openingText)}</span>`:t('暂无公开证据')}</dd></div><div><dt>${t('视频时长')}</dt><dd>${p.durationSeconds?`${fmtNum(p.durationSeconds)} ${t('秒')}`:t('暂无公开证据')}</dd></div><div><dt>${t('真人出镜')}</dt><dd>${p.realPerson===null?t('暂无公开证据'):t(p.realPerson?'是':'否')}</dd></div><div><dt>${t('实际开场方式')}</dt><dd>${p.openingStyle?esc(t(p.openingStyle)):t('暂无公开证据')}</dd></div></dl>
    <div class="benchmark-metrics">${benchmarkMetricList(video.metrics)}</div>
    <div class="benchmark-audience"><b>${t('评论区与受众信息')}</b>${a.available===true?`<p>${t('评论样本')} ${a.sampleCount??0}</p>${highFrequency.length?`<p>${t('高频评论词')} · ${highFrequency.map(row=>`<span translate="no">${esc(row.term)} ${row.count}</span>`).join(' / ')}</p>`:''}${questions.length?`<p>${t('用户在问什么')} · <span translate="no">${esc(questions[0])}</span></p>`:''}${disputes.length?`<p>${t('高频争议点')} · <span translate="no">${esc(disputes[0])}</span></p>`:''}${recognition.length?`<p>${t('用户最认可哪一部分')} · <span translate="no">${esc(recognition[0])}</span></p>`:''}${followUps.length?`<p>${t('用户要求继续讲什么')} · <span translate="no">${esc(followUps[0])}</span></p>`:''}`:`<p>${t('当前采集链路没有这条作品的公开评论文本，不根据评论数量猜测受众观点。')}</p>`}</div>
  </article>`;
}

const rapidStateLabels={hit:'已命中',observing:'监测窗口内','waiting-next':'等待下一条新视频',pending:'等待首次采样'};
function rapidWatchCard(hit){return `<article class="rapid-benchmark-hit"><header><span translate="no">${esc(hit.accountName)}</span><b>${fmtNum(hit.likes)} ${t('赞')}</b></header>
  <h4 translate="no">${esc(hit.title)}</h4><p class="rapid-benchmark-proof">${t('发布后')} ${hit.minutesAfterPublish} ${t('分钟采样')} · ${fmtTime(hit.capturedAt)}</p>
  <dl><div><dt>${t('文案选题')}</dt><dd translate="no">${esc(hit.topic)}</dd></div><div><dt>${t('切入点')}</dt><dd>${esc(t(hit.angle))}</dd></div></dl>
  ${hit.url?`<a href="${esc(hit.url)}" target="_blank" rel="noopener noreferrer">${t('查看公开作品')}</a>`:''}</article>`;}
function rapidWatchView(rapid){
 if(!rapid?.enabled)return '';
 const accounts=rapid.accounts.map(row=>{const latest=row.latest;return `<article class="rapid-benchmark-account ${esc(row.state)}"><header><b translate="no">${esc(row.accountName)}</b><span>${esc(t(rapidStateLabels[row.state]||rapidStateLabels.pending))}</span></header>
   ${latest?`<p translate="no">${esc(latest.title)}</p><small>${latest.publishedAt?fmtTime(latest.publishedAt)+' · ':''}${Number.isFinite(latest.likes)?`${fmtNum(latest.likes)} ${t('赞')}`:t('点赞数待采样')}</small>`:`<p>${t('尚未取得最新公开视频')}</p>`}</article>`;}).join('');
 return `<section class="benchmark-rapid-watch"><div class="benchmark-rapid-head"><div><p class="eyebrow">${t('实时爆发监测')}</p><h3>${t('最新视频半小时千赞')}</h3><p>${t('每 15 分钟检查一次指定对标账号；只有发布后 30 分钟内真实采样达到 1,000 赞才会命中。')}</p></div><strong>${rapid.hits.length}</strong></div>
  <div class="rapid-benchmark-accounts">${accounts}</div>
  <div class="benchmark-insight-block"><h4>${t('命中文案选题与切入点')}</h4>${rapid.hits.length?`<div class="rapid-benchmark-hits">${rapid.hits.map(rapidWatchCard).join('')}</div>`:`<div class="empty">${t('启用后的真实采样尚未发现半小时千赞视频；历史累计点赞不会被倒推成命中。')}</div>`}</div></section>`;
}

export function viewBenchmarkInsights(){
  if(state.status==='idle'||state.status==='loading')return `<section class="section benchmark-intelligence"><div class="section-title"><h3>${t('同赛道内容情报')}</h3><p>${t('正在整理对标账号的热点、选题、包装和公开互动…')}</p></div></section>`;
  if(state.status==='error')return `<section class="section benchmark-intelligence"><div class="section-title"><h3>${t('同赛道内容情报')}</h3><button class="mini-btn" data-benchmark-insights-reload>${t('重新读取')}</button></div><p class="hint">${esc(t(state.error))}</p></section>`;
  const data=state.data?.benchmarks;if(!data?.accountCount)return `<section class="section benchmark-intelligence"><div class="section-title"><h3>${t('同赛道内容情报')}</h3><p>${t('添加对标账号并填写赛道分类后，系统会自动汇总热点、长期选题、包装和评论缺口。')}</p></div>${refreshWarning('data-benchmark-insights-reload')}<div class="empty">${t('至少添加两个同赛道对标账号，才能判断多个账号共同跟进的热点。')}</div></section>`;
  const tracks=data.tracks.map(track=>`<section class="benchmark-track"><div class="benchmark-track-head"><div><p class="eyebrow">${t('赛道')}</p><h3 translate="no">${esc(track.name)}</h3></div><p>${track.accountCount} ${t('个账号')} · ${track.videoCount} ${t('条公开作品')}</p></div>
    <div class="benchmark-insight-block"><h4>${t('近期同赛道热点')}</h4>${track.hotspots.length?`<div class="benchmark-hotspot-grid">${track.hotspots.map(hotspotCard).join('')}</div>`:`<p class="hint">${t('当前没有两个以上账号在相近时间发布相似主题的可核对样本。')}</p>`}</div>
    <div class="benchmark-insight-block"><h4>${t('明显高于账号常态的作品')}</h4>${track.highPerformers.length?`<div class="benchmark-insight-grid">${track.highPerformers.map(highPerformerCard).join('')}</div>`:`<p class="hint">${t('当前没有同时具备账号基线且达到 1.5 倍常态的公开作品。')}</p>`}</div>
    <div class="benchmark-insight-block"><h4>${t('对标账号长期选题')}</h4><div class="benchmark-topic-grid">${track.topicProfiles.map(topicProfileCard).join('')}</div></div>
    <details class="benchmark-packaging" open><summary>${t('同类选题包装与评论缺口')}</summary><p class="hint">${t('标题结构可以直接核对；封面、开头、真人出镜和评论内容只有取得公开证据时才显示。')}</p><div class="benchmark-package-grid">${track.packaging.map(packagingCard).join('')||`<div class="empty">${t('暂无可分析的公开作品')}</div>`}</div></details>
  </section>`).join('');
  return `<section class="section benchmark-intelligence"><div class="benchmark-workspace-head"><p class="eyebrow">${t('对标账号')}</p><button class="mini-btn" data-benchmark-insights-reload>${t('读取已保存数据')}</button></div>${refreshWarning('data-video-refresh-retry')}<div class="benchmark-intelligence-layout">${rapidWatchView(data.rapidWatch)}<section class="benchmark-standard-intelligence"><div class="section-title"><div><h3>${t('同赛道内容情报')}</h3><p>${t('用对标账号自身常态识别有效选题，并把热点、包装、互动和评论缺口拆开核对。')}</p></div></div><div class="benchmark-limitations">${data.limitations.map(item=>`<p>${esc(t(item))}</p>`).join('')}</div>${tracks}</section></div></section>`;
}

export function bindBenchmarkInsights(render){document.querySelector('[data-benchmark-insights-reload]')?.addEventListener('click',()=>void loadVideoCenter(render,{force:true}));document.querySelector('[data-video-refresh-retry]')?.addEventListener('click',()=>void loadVideoCenter(render,{force:true}));}

// 2026-10-20 23:25 预加载：/api/video-center 响应约 2.7MB（br 后 ~158KB），
// 每次进入都重下+重解析会明显卡顿。这里做两件事：
//   1) 模块级缓存（TTL 90s）：再进页面先用缓存秒开，后台静默刷新（SWR）；
//   2) 空闲预取：登录后 3 秒或页面空闲时先把数据拉一次，用户点进"视频数据中心"时通常已在缓存。
const VC_TTL=90*1000;let vcCache={at:0,data:null},vcFlight=null;
async function vcFetch(){
  if(vcFlight)return vcFlight;
  vcFlight=api('/api/video-center').then(data=>{vcCache={at:Date.now(),data};return data;}).finally(()=>{vcFlight=null;});
  return vcFlight;
}
export function preloadVideoCenter(){
  if(vcCache.data&&Date.now()-vcCache.at<VC_TTL)return;
  const run=()=>{void vcFetch().catch(()=>{});};
  if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:4000});
  else setTimeout(run,3000);
}

export async function loadVideoCenter(render,{force=false}={}){
  if(force){vcCache={at:0,data:null};}
  if(syncUnauthorized)return;
  if(S.tab!=='videos')videoSync.cancel();
  if(state.status==='loading')return;
  if(state.status==='ready'&&!force){
    // 已有数据：若缓存新鲜则直接返回；否则静默刷新，不打断阅读
    if(vcCache.data&&Date.now()-vcCache.at<VC_TTL)return;
    try{const data=await vcFetch();state={...state,status:'ready',data,error:'',refreshError:''};render();}
    catch(error){state=videoCenterRefreshFailure(state,error);render();}
    return;
  }
  const id=++requestId;
  if(vcCache.data&&Date.now()-vcCache.at<VC_TTL){
    state={status:'ready',data:vcCache.data,error:'',refreshError:state.refreshError||'',message:state.message};render();
    try{const data=await vcFetch();if(id===requestId){state={...state,status:'ready',data,error:'',refreshError:''};render();}}
    catch(error){if(id===requestId){state=videoCenterRefreshFailure(state,error);render();}}
    return;
  }
  state={...state,status:'loading',error:'',refreshError:''};render();
  try{const data=await vcFetch();if(id!==requestId)return;state={status:'ready',data,error:'',refreshError:'',message:state.message};}
  catch(error){if(id!==requestId)return;if(error.status===401){syncUnauthorized=true;requestId++;videoSync.cancel();}state=videoCenterRefreshFailure(state,error);}
  render();
}

export function bindVideoCenter(render){
  document.querySelector('[data-video-retry]')?.addEventListener('click',()=>void loadVideoCenter(render,{force:true}));
  document.querySelector('[data-video-reload]')?.addEventListener('click',()=>void loadVideoCenter(render,{force:true}));
  document.querySelector('[data-video-refresh-retry]')?.addEventListener('click',()=>void loadVideoCenter(render,{force:true}));
  document.querySelector('[data-video-account]')?.addEventListener('change',event=>{videoSync.cancel();selectedAccount=event.currentTarget.value;selectedVideo='';syncMessageKey='';state.message='';render();});
  document.querySelector('[data-video-select]')?.addEventListener('change',event=>{selectedVideo=event.currentTarget.value;render();});
  document.querySelectorAll('[data-video-stage-jump]').forEach(button=>button.addEventListener('click',()=>document.querySelector(`[data-video-stage="${CSS.escape(button.dataset.videoStageJump)}"]`)?.scrollIntoView({behavior:'smooth',block:'center'})));
  document.querySelector('[data-video-sync]')?.addEventListener('click',async event=>{
    if(syncUnauthorized||videoSync.activeId)return;const id=selectedAccount;syncRender=render;event.currentTarget.disabled=true;
    await videoSync.run(id);if(!syncUnauthorized&&S.tab==='videos'&&selectedAccount===id)render();
  });
  document.querySelectorAll('[data-video-trend]').forEach(button=>button.addEventListener('click',()=>{
    const {video}=selectCurrent(),key=button.dataset.videoTrend,points=video?.series?.[key];if(!points?.length)return;
    const label=video.metrics.find(metric=>metric.key===key)?.label||key;
    openTrendChart(points,label,{unit:points.at(-1)?.unit||'',accountName:video.title,platformLabel:platOf(selectCurrent().account.platform).label,trigger:button});
  }));
}
