import * as echarts from '/vendor/echarts.js';
import {createCollectorLogin,collectorLoginCooldown} from '/js/collector-login-ui.js';
import {normalizeLanguage} from '/js/locales/translate.js';
import {escapeHtml as esc,formatBytes as size,readDesignPalette} from '/shared/ui/base.js';
import {createSectionNavigation} from '/shared/ui/section-navigation.js';

const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const languageKey='zanthos-portal-language',serverLanguageKey='zanthos-server-language',themeKey='zanthos-portal-theme';
let lang=(localStorage.getItem(serverLanguageKey)||localStorage.getItem(languageKey))==='en'?'en':'zh';
const collectorLanguage=()=>normalizeLanguage(localStorage.getItem(languageKey)||lang);
const weiboCopy={zh:{name:'微博',login:'登录／验证微博账号',note:'使用服务器专用微博账号；不要导入创作者个人账号；更改出口后需要重新登录。'},'zh-TW':{name:'微博',login:'登入／驗證微博帳號',note:'請使用伺服器專用微博帳號，不要匯入創作者個人帳號；更改出口後需要重新登入。'},en:{name:'Weibo',login:'Sign in / verify Weibo account',note:'Use a dedicated server Weibo account rather than a creator’s personal account. Sign in again after changing the egress configuration.'},vi:{name:'Weibo',login:'Đăng nhập / xác minh Weibo',note:'Dùng tài khoản Weibo riêng cho máy chủ, không nhập tài khoản cá nhân của nhà sáng tạo. Đăng nhập lại sau khi đổi cấu hình IP ra.'}};
const weiboText=()=>weiboCopy[collectorLanguage()]||weiboCopy.en;
const en={skip:'Skip to content',brand:'ZANTHOS Server',loading:'Reading data',firstData:'Waiting for the first response',language:'Language',lightTheme:'Light',darkTheme:'Dark',refresh:'Refresh now',navigation:'Server navigation',nodes:'Nodes & tunnels',schedule:'Collection & scheduling',queue:'Queues & tasks',updates:'Updates & releases',pool:'Accounts & credentials',logs:'Logs, alerts & customers',accessStopped:'Management data access has stopped',signIn:'Sign in again',nodesIntro:'Compare the current instance, server directory and application traffic. Keep configuration separate from observed responses.',nodeCheck:'Check node connection',originCheck:'Check origin instance',trafficRefresh:'Refresh traffic samples',requestMetric:'Requests in the last 5 minutes',appTrafficMetric:'Application traffic',tunnelMetric:'Measured tunnel usage',currentOrigin:'Current responding instance',notRead:'Not read yet',originBoundary:'A health response only proves that this address returned a service declaration. Compare the expected instanceId before confirming server identity.',trafficTitle:'Response and request traffic',trafficCaption:'Application request and response bodies, grouped every 10 seconds',sourceTitle:'Traffic sources',tunnelTitle:'Tunnel limits and usage',directory:'Server directory',directoryBoundary:'The directory is assignment configuration, not proof of connections or availability. This page does not probe other nodes.',name:'Name',endpoint:'Endpoint',region:'Region',priority:'Priority',configuration:'Configuration',scheduleIntro:'Review monitored accounts, data timestamps and collection queues. Manage credentials in the account pool.',managePool:'Open account pool',accountMetric:'Enabled monitored accounts',targetMetric:'Unique collection targets',targetBoundary:'Identical targets share collection',inFlight:'Collecting now',queueJump:'Task details are in Queues & tasks',platformTitle:'Accounts by platform',accountsTitle:'Monitored accounts and owners',accountsCaption:'The timestamp may fall back to account configuration changes and does not prove freshness for each metric. Missing readings remain unknown.',searchAccounts:'Search account, platform or owner',account:'Account',platform:'Platform',type:'Type',owner:'Owner',fetchState:'Collection status',followers:'Followers',latestData:'Account/snapshot updated',queueIntro:'Review staggered platform tasks, concurrency and next collection times. This page does not change scheduling policy.',queueTitle:'Collection results by platform',queueSession:'Totals for the current server process',queueTargets:'Collection target queue',target:'Target',status:'Status',subscribers:'Subscriber accounts',lastCollection:'Last collection',nextCollection:'Next collection',updatesIntro:'Read the current descriptors for all four channels without changing releases or installing clients.',signatureBoundary:'These are descriptor declarations. This page does not verify public-key signatures or download and hash artifacts. A successful read does not mean clients have updated.',poolIntro:'Manage only the server public-data collector accounts. Review ordinary platform sign-ins and verification windows separately.',addCollector:'Add collector account',closeWindows:'Close verification windows',collectorMetric:'Server collector accounts',windowsMetric:'Open verification windows',collectorTitle:'Server public-data collector accounts',collectorCaption:'Sign-in state comes from the latest actual collection result',loginState:'Sign-in state',egress:'Egress',actions:'Actions',savedCredentials:'Ordinary platform sign-ins',windowStatesTitle:'Verification sessions and runtime windows',logsIntro:'Review recent events and alerts. Customer ownership is read-only here and does not grant new permissions.',recentEvents:'Recent integration events',eventBoundary:'Latest 20 events; not a complete system log or account audit',time:'Time',event:'Event',subject:'Subject',alerts:'Recent alerts',alertBoundary:'Displaying an alert does not mean it has been handled or recovered',customers:'Customers and account ownership',customerBoundary:'User management permissions and disabled state are determined by server account management',email:'Email',role:'Role',monitoredCount:'Monitored accounts',addCollectorTitle:'Add a server collector account',addCollectorCaption:'Each account uses an assigned node, fixed egress and isolated browser profile',close:'Close',displayName:'Display name',fixedEgress:'Fixed egress',loginLabel:'Sign-in label',loginLabelHint:'Use a masked name, never a password',credential:'Sign-in credential',credentialHint:'Optional; credentials are stored encrypted on the server',locale:'Locale',timezone:'Time zone',cancel:'Cancel',saveCollector:'Save and monitor',unknown:'Unknown',none:'No data',responseReceived:'Response received',readFailed:'Read failed',loginExpired:'Your sign-in has expired. Sign in again before reading management data.',forbidden:'This account does not have administrator access. Automatic refresh and management actions have stopped.',refreshFailed:'The latest read failed. Previously displayed data has not been refreshed.',requestFailed:'Request failed',timeout:'The request timed out',networkFailed:'The server could not be reached',refreshed:'Read at',total:'Total',sent:'Sent',received:'Received',requests:'Requests',bytes:'Bytes',healthy:'Healthy',attention:'Needs attention',ready:'Ready',running:'Running',headless:'Headless browsers',processes:'Processes',notConnected:'Not connected',noTelemetry:'Measured tunnel telemetry is not connected',noLimit:'Provider limit not provided',telemetryStale:'Telemetry is older than 60 seconds',telemetryCurrent:'Telemetry timestamp is current',activeConnections:'Active connections',noAccounts:'No matching monitored accounts',own:'Operating account',benchmark:'Benchmark account',noCollectors:'No server collector accounts configured',noLoginLabel:'No sign-in label',credentialMissing:'No sign-in credential configured',lastSuccess:'Last success',lastFailure:'Last failure',untested:'Not tested yet',unbound:'Unassigned',loginWeibo:'Sign in / verify Weibo account',detectAgain:'Check again',delete:'Delete',selectEgress:'Configure a fixed egress in administrator resources first',noCredentials:'No platform sign-ins recorded',ordinaryLogin:'Ordinary collector sign-in',visibleWindow:'Visible window',verificationSession:'Verification session',headlessPools:'Headless browser pools',leases:'In use',auxProcesses:'Auxiliary collector processes',noQueue:'No collection targets in this process queue',noDirectory:'No server directory entries configured',enabled:'Enabled',disabled:'Disabled',hostname:'Host name',uptime:'Process uptime',memory:'Resident memory',address:'Current address',instanceId:'Declared instance ID',service:'Service declaration',protocol:'Protocol',notDeclared:'Not declared',uptimeUnit:'hours',noEvents:'No events in the returned range',noAlerts:'No alerts in the returned range',noUsers:'No customer records returned',notConfigured:'Not configured',descriptorFailed:'Descriptor unavailable',descriptorDeclared:'Descriptor read; signature not verified here',version:'Version',artifact:'Artifact',artifactBytes:'Declared bytes',sha256:'Declared SHA-256',publishedAt:'Published at',download:'Download declared artifact',invalidDescriptor:'The descriptor fields are invalid',unsupportedChannel:'Descriptor channel mismatch',weiboNote:'Use a dedicated server Weibo account rather than a creator’s personal account. Sign in again after changing the egress configuration.',configureEgress:'Configure and verify an enabled fixed egress IP first',collectorAdded:'Collector account added',deleteConfirm:'Delete this server collector account and its isolated browser profile?',collectorDeleted:'Collector account deleted',collectorResumed:'Account enabled. Its sign-in state will be checked during the next actual collection.',windowsClosed:'Verification windows closed',noCloseWindows:'There are no supported verification windows to close',windowsPartial:'Some verification windows could not be closed',admin:'Administrator',user:'User'};
const zh={unknown:'未知',none:'尚无数据',responseReceived:'已读取响应',readFailed:'读取失败',loginExpired:'登录已过期，请重新登录后读取管理数据。',forbidden:'当前账号没有管理员权限；自动刷新与管理操作已停止。',refreshFailed:'本次读取失败；页面保留的是上次数据，尚未刷新。',requestFailed:'请求失败',timeout:'请求超时',networkFailed:'无法连接服务器',refreshed:'读取于',total:'累计',sent:'发',received:'回',requests:'请求',bytes:'字节',healthy:'正常',attention:'需关注',ready:'可用',running:'运行中',headless:'无头浏览器',processes:'进程',notConnected:'未连接',noTelemetry:'真实隧道遥测尚未接入',noLimit:'供应商未提供上限',telemetryStale:'遥测已超过 60 秒未更新',telemetryCurrent:'遥测时间在当前窗口内',activeConnections:'活动连接',noAccounts:'没有匹配的监测账号',own:'运营中账号',benchmark:'对标账号',noCollectors:'尚未配置服务器采集账号',noLoginLabel:'未填写登录标识',credentialMissing:'未配置登录凭据',lastSuccess:'最近成功',lastFailure:'最近失败',untested:'尚未实测',unbound:'未绑定',loginWeibo:'登录／验证微博账号',detectAgain:'重新检测',delete:'删除',selectEgress:'请先在管理员资源中配置固定出口',noCredentials:'尚无平台登录态',ordinaryLogin:'普通采集登录',visibleWindow:'可见窗口',verificationSession:'验证会话',headlessPools:'无头浏览器进程池',leases:'使用中',auxProcesses:'辅助采集进程',noQueue:'当前服务进程暂无采集目标队列',noDirectory:'尚未配置服务器目录条目',enabled:'已启用',disabled:'已停用',hostname:'主机名',uptime:'进程运行时间',memory:'常驻内存',address:'当前地址',instanceId:'声明的实例 ID',service:'服务声明',protocol:'协议',notDeclared:'未声明',uptimeUnit:'小时',noEvents:'返回范围内暂无事件',noAlerts:'返回范围内暂无告警',noUsers:'未返回客户记录',notConfigured:'未配置',descriptorFailed:'描述符不可用',descriptorDeclared:'已读取描述符；本页未验签',version:'版本',artifact:'产物',artifactBytes:'声明字节数',sha256:'声明的 SHA-256',publishedAt:'发布时间',download:'下载描述符声明的产物',invalidDescriptor:'描述符字段无效',unsupportedChannel:'描述符通道不一致',weiboNote:'使用服务器专用微博账号；不要导入创作者个人账号；更改出口后需要重新登录。',configureEgress:'请先配置并验证已启用的固定出口 IP',collectorAdded:'采集账号已加入',deleteConfirm:'删除这个服务器采集账号及其独立浏览器资料？',collectorDeleted:'采集账号已删除',collectorResumed:'账号已重新启用，将在下一次真实采集中复核登录态',windowsClosed:'验证窗口已关闭',noCloseWindows:'当前没有支持关闭的验证窗口',windowsPartial:'部分验证窗口未能关闭',admin:'管理员',user:'用户'};
const staticZh=new Map();
Object.assign(en,{originCheck:'Verify host identity',originBoundary:'Identity check uses only instanceId; it does not prove this host is available or its data is fresh.'});
Object.assign(en,{banFlag:'Ban flag',banFlagBoundary:'Only the recorded ban flag is shown. Current sessions and actual access outcomes need separate checks.',flagged:'Marked',notFlagged:'Not marked',taskHealthMetric:'Scheduled tasks needing attention',taskHealthChecked:'Scheduled-task check',taskHealthBoundary:'Matching execution failures are logged once every 24 hours',taskHealthTitle:'Windows scheduled-task health',taskHealthCaption:'Read-only check of ZANTHOS-* tasks and their configured exit-code rules',taskName:'Task',taskResult:'Last result',lastRun:'Last run',nextRun:'Next run',noTasks:'No ZANTHOS scheduled tasks were returned',taskQueryFailed:'Scheduled-task status could not be read',taskHealthy:'Healthy',taskFailed:'Failed',neverRun:'Never run',taskReported:'Check reported a finding',taskRulesUnavailable:'Exit-code rules unavailable'});
Object.assign(zh,{originCheck:'核对主机身份',originBoundary:'身份核对只看 instanceId，不代表该主机可用或数据新鲜。'});
Object.assign(zh,{flagged:'已标记',notFlagged:'未标记',taskHealthMetric:'计划任务需关注',taskHealthChecked:'计划任务检查时间',taskHealthBoundary:'相同执行故障 24 小时内提示一次',taskHealthTitle:'Windows 计划任务健康',taskHealthCaption:'只读检查 ZANTHOS-* 任务及配置的退出码规则',taskName:'任务',taskResult:'最近结果',lastRun:'最近运行',nextRun:'下次运行',noTasks:'未返回 ZANTHOS 计划任务',taskQueryFailed:'无法读取计划任务状态',taskHealthy:'正常',taskFailed:'失败',neverRun:'从未运行',taskReported:'检查有结果',taskRulesUnavailable:'退出码规则未读到'});
for(const node of $$('[data-i18n]'))if(!staticZh.has(node.dataset.i18n))staticZh.set(node.dataset.i18n,node.textContent);
const t=key=>(lang==='en'?en[key]:zh[key]||staticZh.get(key))||key;
const locale=()=>lang==='en'?'en-US':'zh-CN';
const count=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?new Intl.NumberFormat(locale()).format(Number(value)):t('notConfigured');
const time=value=>{if(value===null||value===undefined||value==='')return t('none');const date=new Date(value);return Number.isFinite(date.valueOf())?date.toLocaleString(locale(),{hour12:false}):t('unknown');};
const stateNames={healthy:['正常','Healthy'],waiting:['等待首次数据','Waiting for first data'],'login-required':['需要登录','Sign-in required'],verification:['需要本人验证','Verification required'],failed:['采集失败','Collection failed'],'task-failed':['失败','Failed'],saved:['已保存','Saved'],expired:['已失效','Expired'],'not-connected':['未连接','Not connected'],ready:['可用','Ready'],awaiting_admin:['等待管理员','Awaiting administrator'],cooldown:['冷却中','Cooling down'],queued:['排队中','Queued'],collecting:['采集中','Collecting'],fresh:['当前窗口已有快照','Snapshot in the current window'],backoff:['等待重试','Backoff'],pending:['等待中','Pending'],delivered:['已送达','Delivered'],disabled:['未启用','Disabled'],retrying:['等待重试','Retrying'],running:['运行中','Running'],'never-run':['从未运行','Never run']};
const stateLabel=value=>stateNames[value]?.[lang==='en'?1:0]||String(value||t('unknown'));
stateNames.reported=['检查有结果','Check reported a finding'];
const dispatchStates={
 ACCOUNT_DISABLED:['监测已暂停','Monitoring paused'],
 SKIPPED_NOT_ELIGIBLE:['由客户端采集','Collects on the client'],
 COLLECTION_AUTH_REVOKED:['采集授权已撤销','Collection authorization revoked'],
 COLLECTION_IN_FLIGHT:['采集任务已派发','Collection dispatched'],
 COLLECTION_CIRCUIT_OPEN:['连续失败，已暂停重试','Retries suspended after repeated failures'],
 PLATFORM_COOLDOWN:['平台冷却中','Platform cooldown'],
 COLLECTION_BACKOFF:['等待重试','Waiting to retry'],
 COLLECTION_NOT_DUE:['等待下次采集','Waiting for the next collection'],
 COLLECTION_WAITING_SLOT:['等待可用采集位','Waiting for a collection slot'],
 COLLECTION_WAITING_PLATFORM:['等待同平台任务完成','Waiting for the platform lane'],
};
const stateClass=value=>['healthy','saved','ready','delivered','fresh'].includes(value)?'ok':['failed','expired','login-required'].includes(value)?'bad':'warn';
const platforms={douyin:['抖音','Douyin'],xiaohongshu:['小红书','Xiaohongshu'],weibo:['微博','Weibo'],kuaishou:['快手','Kuaishou']};
const platformName=value=>value==='weibo'?weiboText().name:platforms[value]?.[lang==='en'?1:0]||String(value||t('unknown'));
const empty=(id,message,columns)=>{$('#'+id).innerHTML=columns?`<tr><td colspan="${columns}" class="empty">${esc(t(message))}</td></tr>`:`<p class="empty">${esc(t(message))}</p>`;};
const charts={},sectionData={};
let latest=null,busy=false,consecutiveFailures=0,authorizationStopped=false,authorizationStatus=null,snapshotAvailable=false,toastTimer,pollTimer,generation=0;
const authController=new AbortController();
const collectorLogin=createCollectorLogin({language:collectorLanguage,onChange:()=>refresh(),notify:message=>toast(message)});
function toast(message){const node=$('#toast');node.textContent=message;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),3200);}
function enableManagement(){for(const node of $$('#addCollector,#closeWindows,#saveCollector,#collectorRows button'))node.disabled=authorizationStopped||!snapshotAvailable;}
function stopAuthorization(status){
 if(authorizationStopped)return;
 authorizationStopped=true;authorizationStatus=status;snapshotAvailable=false;generation++;clearTimeout(pollTimer);authController.abort();
 $('#authorizedContent').hidden=true;$('#accessNotice').hidden=false;$('#dataNotice').hidden=true;
 $('#accessReason').textContent=t(status===401?'loginExpired':'forbidden');$('#liveState').className='live off';$('#liveState span').textContent=t('readFailed');
 $('#refresh').disabled=true;for(const node of $$('[data-section-target]'))node.disabled=true;
 for(const dialog of $$('dialog[open]'))dialog.close();enableManagement();
}
async function api(path,options={}){
 if(authorizationStopped)throw Object.assign(Error(t('forbidden')),{status:403});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 const abort=()=>controller.abort();authController.signal.addEventListener('abort',abort,{once:true});
 try{
  const response=await fetch(path,{cache:'no-store',credentials:'same-origin',...options,signal:controller.signal,headers:{Accept:'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});
  if(response.status===401||response.status===403){stopAuthorization(response.status);throw Object.assign(Error(t(response.status===401?'loginExpired':'forbidden')),{status:response.status});}
  if(response.status===204)return null;
  const body=await response.json().catch(()=>null);
  if(!response.ok)throw Object.assign(Error(lang==='zh'&&body?.error?body.error:`${t('requestFailed')} (${response.status})`),{status:response.status});
  if(body===null)throw Error(t('requestFailed'));
  return body;
 }catch(error){if(error.name==='AbortError'&&!authorizationStopped)throw Error(t('timeout'));throw error;}
 finally{clearTimeout(timer);authController.signal.removeEventListener('abort',abort);}
}

// Admin-only dispatch readiness summary. It intentionally lives in the server
// console and reads the same protected endpoints as the dispatch control plane.
const readinessCopy={
 zh:{title:'派采就绪汇总',caption:'仅管理员可见；来源为当前派采状态。',pending:'派采待就绪',nodeMissing:'节点未接入',profileMissing:'IP 待就绪',ready:'就绪',column:'派采就绪',copy:'复制待就绪清单',copied:'已复制',copyFailed:'复制失败',refresh:'刷新就绪',refreshing:'刷新中…',aria:'派采待就绪 {total}：节点未接入 {nodes} · IP 待就绪 {profiles}',unavailable:'—'},
 en:{title:'Dispatch readiness',caption:'Admin-only; sourced from the current dispatch status.',pending:'Dispatch pending',nodeMissing:'Node not connected',profileMissing:'IP profile pending',ready:'Ready',column:'Dispatch readiness',copy:'Copy pending list',copied:'Copied',copyFailed:'Copy failed',refresh:'Refresh readiness',refreshing:'Refreshing…',aria:'Dispatch pending {total}: node not connected {nodes} · IP profile pending {profiles}',unavailable:'—'}
};
const readinessLabels=()=>readinessCopy[lang]||readinessCopy.zh;
let readinessAccounts=new Map();
let dispatchReadiness=null;
let readinessAt=0;
let readinessBusy=null;
function readinessKey(account){
 if(!dispatchReadiness||dispatchReadiness.controlRegion!=='shenzhen')return '';
 const node=String(account?.collectNode||'').trim().toLowerCase();
 if(!['vn','th'].includes(node))return '';
 const state=dispatchReadiness.nodes?.[node];
 if(!state||state.online!==true)return 'nodeMissing';
 const profile=String(account?.collectIpProfile||'').trim();
 const profiles=Array.isArray(state.profiles)?state.profiles:[];
 if(profile&&!profiles.includes(profile))return 'profileMissing';
 return 'ready';
}
async function refreshReadiness(force=false){
 if(readinessBusy)return readinessBusy;
 if(!force&&readinessAt&&Date.now()-readinessAt<10000)return;
 readinessBusy=(async()=>{
  try{
   const [accounts,dispatch]=await Promise.all([api('/api/accounts'),api('/api/admin/dispatch/status')]);
   const list=Array.isArray(accounts?.accounts)?accounts.accounts:[];
   readinessAccounts=new Map(list.filter(account=>account?.id).map(account=>[String(account.id),account]));
   dispatchReadiness=dispatch&&typeof dispatch==='object'?dispatch:null;
  }catch(error){
   readinessAccounts=new Map();
   dispatchReadiness=null;
  }finally{
   readinessAt=Date.now();
   readinessBusy=null;
  }
 })();
 return readinessBusy;
}
async function writeReadinessClipboard(text){
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true;}}catch{}
 try{
  const area=document.createElement('textarea');
  area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.left='-9999px';
  document.body.appendChild(area);area.select();const ok=document.execCommand('copy');area.remove();return ok;
 }catch{return false;}
}
function pendingReadinessAccounts(){
 return [...readinessAccounts.values()].filter(account=>{
  const key=readinessKey(account);return key==='nodeMissing'||key==='profileMissing';
 });
}
function renderReadiness(){
 const text=readinessLabels();
 const heading=$('#dispatchReadinessHeading');if(heading)heading.textContent=text.title;
 const caption=$('#dispatchReadinessCaption');if(caption)caption.textContent=text.caption;
 const column=$('#readinessColumnHeading');if(column)column.textContent=text.column;
 const panel=$('#dispatchReadinessPanel'),summary=$('#dispatchReadinessSummary');
 if(!panel||!summary)return;
 if(!dispatchReadiness||dispatchReadiness.controlRegion!=='shenzhen'){
  panel.hidden=true;summary.replaceChildren();summary.dataset.readinessKey='';return;
 }
 let nodeMissing=0,profileMissing=0;
 for(const account of readinessAccounts.values()){
  const key=readinessKey(account);
  if(key==='nodeMissing')nodeMissing+=1;
  else if(key==='profileMissing')profileMissing+=1;
 }
 const total=nodeMissing+profileMissing;
 panel.hidden=false;
 const key=JSON.stringify([total,nodeMissing,profileMissing,text.pending,text.nodeMissing,text.profileMissing,text.copy,text.refresh,text.refreshing]);
 if(summary.dataset.readinessKey===key)return;
 summary.dataset.readinessKey=key;
 summary.setAttribute('aria-label',String(text.aria).replace('{total}',String(total)).replace('{nodes}',String(nodeMissing)).replace('{profiles}',String(profileMissing)));
 summary.replaceChildren();
 const head=document.createElement('strong');head.className='dispatch-readiness-total';head.textContent=text.pending+' '+total;summary.appendChild(head);
 const counts=document.createElement('span');counts.className='dispatch-readiness-counts';counts.textContent=text.nodeMissing+' '+nodeMissing+' · '+text.profileMissing+' '+profileMissing;summary.appendChild(counts);
 const copyButton=document.createElement('button');copyButton.type='button';copyButton.id='dispatchReadinessCopy';copyButton.className='secondary compact readiness-action';copyButton.textContent=text.copy;copyButton.title=text.copy;
 copyButton.addEventListener('click',async()=>{
  if(copyButton.disabled)return;
  copyButton.disabled=true;
  const pending=pendingReadinessAccounts();
  const lines=pending.map(account=>[
   text[readinessKey(account)],
   account.name||account.id||'',
   'uid='+(account.uid||'-'),
   'node='+(account.collectNode||'auto'),
   'profile='+(account.collectIpProfile||'-'),
   'id='+(account.id||'-'),
  ].join(' | '));
  const ok=await writeReadinessClipboard([text.copy+' ('+pending.length+')',...lines].join('\n'));
  copyButton.textContent=ok?text.copied:text.copyFailed;
  copyButton.disabled=false;
  setTimeout(()=>{if(copyButton.isConnected)copyButton.textContent=text.copy;},1600);
 });
 summary.appendChild(copyButton);
 const refreshButton=document.createElement('button');refreshButton.type='button';refreshButton.id='dispatchReadinessRefresh';refreshButton.className='secondary compact readiness-action';refreshButton.textContent=text.refresh;refreshButton.title=text.refresh;
 refreshButton.addEventListener('click',async()=>{
  if(refreshButton.disabled)return;
  refreshButton.disabled=true;const original=refreshButton.textContent;refreshButton.textContent=text.refreshing;
  try{
   await refreshReadiness(true);
   if(latest)renderAccounts(latest);
   renderReadiness();
  }finally{
   if(refreshButton.isConnected){refreshButton.disabled=false;refreshButton.textContent=original;}
  }
 });
 summary.appendChild(refreshButton);
}
function chart(id){const node=document.getElementById(id);if(!node||node.closest('[data-section]')?.hidden)return null;return charts[id]||=(echarts.init(node,null,{renderer:'svg'}));}
function emptyChart(id,blankId,empty,message){const host=document.getElementById(id),node=document.getElementById(blankId);if(host)host.classList.toggle('empty-state',empty);if(node){if(host&&node.parentNode!==host)host.appendChild(node);node.textContent=message||t('notConfigured');node.hidden=!empty;}}
function option(id,value){chart(id)?.setOption(value,true);}
function renderCharts(data){
 const palette=readDesignPalette(),colors={blue:palette.brand,cyan:palette.brandStrong,green:palette.positive,amber:palette.warning,red:palette.negative,muted:palette.muted,grid:palette.line};
 const axis={axisLine:{lineStyle:{color:colors.grid}},axisLabel:{color:colors.muted,fontSize:10},splitLine:{lineStyle:{color:colors.grid}}};
 const traffic=data.traffic||{},series=traffic.series||[],times=series.map(item=>new Date(item.at).toLocaleTimeString(locale(),{hour12:false,minute:'2-digit',second:'2-digit'}));
 emptyChart('trafficChart','trafficChartEmpty',!series.length,t('notConfigured'));
 option('trafficChart',{animation:false,tooltip:{trigger:'axis'},legend:{top:8,right:14,textStyle:{color:colors.muted},data:[t('received'),t('sent'),t('requests')]},grid:{left:58,right:24,top:60,bottom:56},xAxis:{type:'category',data:times,...axis},yAxis:[{type:'value',name:t('bytes'),nameTextStyle:{color:colors.muted},...axis},{type:'value',name:t('requests'),nameTextStyle:{color:colors.muted},...axis}],dataZoom:[{type:'inside'},{type:'slider',height:16,bottom:12,borderColor:palette.line,backgroundColor:palette.surface,fillerColor:palette.surfaceRaised,textStyle:{color:colors.muted}}],series:[{name:t('received'),type:'line',showSymbol:false,lineStyle:{width:2,color:colors.blue},itemStyle:{color:colors.blue},data:series.map(item=>item.bytesOut)},{name:t('sent'),type:'line',showSymbol:false,lineStyle:{width:2,color:colors.cyan},itemStyle:{color:colors.cyan},data:series.map(item=>item.bytesIn)},{name:t('requests'),type:'bar',yAxisIndex:1,itemStyle:{color:colors.green,opacity:.45,borderRadius:[3,3,0,0]},data:series.map(item=>item.requests)}]});
 const sources=(traffic.sources||[]).slice(0,8);
 emptyChart('sourceChart','sourceChartEmpty',!sources.length,t('notConfigured'));
 option('sourceChart',{animation:false,tooltip:{trigger:'item',formatter:item=>`${esc(item.name)}<br>${size(item.value)}`},grid:{left:94,right:25,top:16,bottom:34},xAxis:{type:'value',...axis},yAxis:{type:'category',data:sources.map(item=>String(item.actors?.[0]||item.key||'').slice(0,16)),...axis},series:[{type:'bar',data:sources.map(item=>(item.bytesIn||0)+(item.bytesOut||0)),itemStyle:{color:colors.cyan,borderRadius:[0,5,5,0]},barMaxWidth:20}]});
 const tunnel=data.tunnel||{},limit=tunnel.byteLimit,used=tunnel.usageBytes,hasLimit=tunnel.available&&Number.isFinite(limit)&&limit>0&&Number.isFinite(used),percent=hasLimit?Math.min(100,used/limit*100):0;
 emptyChart('tunnelChart','tunnelChartEmpty',!(tunnel.available&&Number.isFinite(tunnel.byteLimit)&&tunnel.byteLimit>0),t('notConfigured'));
 option('tunnelChart',{animation:false,series:[{type:'gauge',startAngle:210,endAngle:-30,min:0,max:100,radius:'82%',center:['50%','55%'],progress:{show:hasLimit,width:13,itemStyle:{color:tunnel.stale?colors.amber:colors.green}},axisLine:{lineStyle:{width:13,color:[[1,colors.grid]]}},axisTick:{show:false},splitLine:{show:false},axisLabel:{show:false},pointer:{show:false},anchor:{show:false},title:{offsetCenter:[0,'30%'],color:colors.muted,fontSize:11},detail:{offsetCenter:[0,'-4%'],color:palette.text,fontSize:24,formatter:hasLimit?`${percent.toFixed(1)}%`:t('notConfigured')},data:[{value:percent,name:hasLimit?`${size(used)} / ${size(limit)}`:t(tunnel.available?'noLimit':'notConnected')}]}]});
 const distribution=new Map();for(const account of data.accounts?.items||[])distribution.set(account.platform,(distribution.get(account.platform)||0)+1);const entries=[...distribution].sort((a,b)=>b[1]-a[1]);
 option('platformChart',{animation:false,tooltip:{trigger:'axis'},grid:{left:54,right:20,top:15,bottom:55},xAxis:{type:'category',data:entries.map(item=>platformName(item[0])),axisLabel:{color:colors.muted,rotate:22},axisLine:axis.axisLine},yAxis:{type:'value',minInterval:1,...axis},series:[{type:'bar',data:entries.map(item=>item[1]),barMaxWidth:30,itemStyle:{color:colors.blue,borderRadius:[5,5,0,0]}}]});
 const queue=Object.entries(data.queue?.platforms||{}),queueLabels=lang==='en'?['Succeeded','Failed','Verification']:['成功','失败','验证'];
 option('queueChart',{animation:false,tooltip:{trigger:'axis'},legend:{top:8,data:queueLabels,textStyle:{color:colors.muted}},grid:{left:48,right:18,top:42,bottom:55},xAxis:{type:'category',data:queue.map(item=>platformName(item[0])),axisLabel:{color:colors.muted,rotate:20},axisLine:axis.axisLine},yAxis:{type:'value',minInterval:1,...axis},series:['successes','failures','verification'].map((key,index)=>({name:queueLabels[index],type:'bar',stack:'queue',data:queue.map(item=>item[1][key]||0),itemStyle:{color:[colors.green,colors.red,colors.amber][index]}}))});
}
function renderAccounts(data){
 const query=$('#accountSearch').value.trim().toLowerCase(),rows=(data.accounts?.items||[]).filter(item=>!query||[item.name,item.handle,item.platform,item.ownerName].some(value=>String(value||'').toLowerCase().includes(query)));
 const labels=readinessLabels();
$('#accountRows').innerHTML=rows.length?rows.map(item=>{const readiness=readinessKey(readinessAccounts.get(String(item.id||'')));const label=readiness?labels[readiness]:labels.unavailable;const badge=readiness?`<span class="pill ${readiness==='ready'?'ok':'warn'}" data-readiness-badge="${readiness}">${esc(label)}</span>`:`<span class="pill" data-readiness-badge="">${esc(label)}</span>`;return `<tr><td><b>${esc(item.name||item.handle||item.id)}</b><small>${esc(item.id)}</small></td><td>${esc(platformName(item.platform))}</td><td><span class="pill">${esc(t(item.role==='benchmark'?'benchmark':'own'))}</span></td><td>${badge}</td><td>${esc(item.ownerName||t('notConfigured'))}</td><td><span class="pill">${esc(stateLabel(item.health||'unknown'))}</span></td><td>${item.followers==null?esc(t('notConfigured')):count(item.followers)}</td><td>${esc(time(item.updatedAt))}</td></tr>`;}).join(''):'';if(!rows.length)empty('accountRows','noAccounts',8);
}
function renderDispatch(dispatch){
 if(!dispatch)return '';
 const label=dispatchStates[dispatch.reason]?.[lang==='en'?1:0]||dispatch.reason;
 return `<small>${esc(label)}${dispatch.nextDueAt?esc(' · '+time(dispatch.nextDueAt)):''}</small>${dispatch.lastFailure?`<small>${esc(dispatch.lastFailure)}</small>`:''}`;
}
function renderCollectors(data){
 const rows=data.collector?.accounts||[];
 $('#collectorRows').innerHTML=rows.map(item=>`<tr><td><b>${esc(item.name)}</b><small>${esc(item.loginLabel||t('noLoginLabel'))}</small></td><td>${esc(platformName(item.platform))}</td><td><span class="pill ${stateClass(item.status)}">${esc(item.credentialConfigured?stateLabel(item.status):t('credentialMissing'))}</span><small>${esc(item.lastSuccessAt?t('lastSuccess')+' '+time(item.lastSuccessAt):item.lastFailureAt?t('lastFailure')+' '+time(item.lastFailureAt):t('untested'))}</small></td><td>${esc(item.exit?.name||t('unbound'))}<small>${esc(stateLabel(item.exit?.status))}</small></td><td><div class="row-actions">${item.platform==='weibo'?(collectorLoginCooldown(item,collectorLanguage())?`<span data-collector-cooldown role="status">${esc(collectorLoginCooldown(item,collectorLanguage()))}</span>`:`<button data-action="login" data-id="${esc(item.id)}">${esc(weiboText().login)}</button>`):`<button data-action="resume" data-id="${esc(item.id)}">${esc(t('detectAgain'))}</button>`}<button class="danger" data-action="delete" data-id="${esc(item.id)}">${esc(t('delete'))}</button></div></td></tr>`).join('');if(!rows.length)empty('collectorRows','noCollectors',5);
 const selected=$('#exitSelect').value;$('#exitSelect').innerHTML=(data.collector?.exits||[]).filter(item=>item.enabled).map(item=>`<option value="${esc(item.id)}" data-node="${esc(item.nodeId)}" ${item.id===selected?'selected':''}>${esc(item.name)} · ${esc(item.countryCode||item.region||t('unknown'))} · ${esc(stateLabel(item.status))}</option>`).join('')||`<option value="">${esc(t('selectEgress'))}</option>`;
 enableManagement();
}
function renderStates(data){
 const creds=data.credentials||[];$('#loginStates').innerHTML=creds.map(item=>`<div class="status-row"><span><b>${esc(platformName(item.platform))}</b><small>${esc(item.nickname||item.uid||t('ordinaryLogin'))}</small></span><span class="pill ${stateClass(item.state)}">${esc(stateLabel(item.state))}</span></div>`).join('');if(!creds.length)empty('loginStates','noCredentials');
 const browser=data.server?.backgroundBrowsers||{},windows=data.server?.openWindows||[];
 const rows=[...windows.map(item=>({name:platformName(item.platform),value:`${t(item.officialWindow?'visibleWindow':'verificationSession')} · ${stateLabel(item.state)}`})),{name:t('headlessPools'),value:`${count(browser.browsers)} / ${t('leases')} ${count(browser.leases)}`},{name:t('auxProcesses'),value:count(data.server?.managedProcesses?.active)}];
 $('#windowStates').innerHTML=rows.map(item=>`<div class="status-row"><span>${esc(item.name)}</span><span>${esc(item.value)}</span></div>`).join('');
}
function renderQueue(data){
 const rows=data.queue?.items||[];$('#queueRows').innerHTML=rows.map(item=>`<tr><td>${esc(platformName(item.platform))}</td><td><code>${esc(item.targetId)}</code></td><td><span class="pill ${stateClass(item.state)}">${esc(stateLabel(item.state))}</span></td><td>${count(item.subscribers)}</td><td>${esc(time(item.lastCollectedAt))}</td><td>${esc(time(item.nextCollectionAt))}</td></tr>`).join('');if(!rows.length)empty('queueRows','noQueue',6);
 const health=data.taskHealth||{},summary=health.summary||{},tasks=health.items||[];
 $('#taskHealthState').textContent=health.available?count(summary.attention):t('notConfigured');
 $('#taskHealthState').className=health.available&&summary.attention>0?'bad':'';
 $('#taskHealthHint').textContent=health.available?[
  `${t('taskHealthy')} ${count(summary.healthy)}`,`${t('running')} ${count(summary.running)}`,
  `${t('taskReported')} ${count(summary.reported??0)}`,`${t('neverRun')} ${count(summary.neverRun??0)}`,
  `${t('taskFailed')} ${count(summary.failed)}`,...(health.rules?.available===false?[t('taskRulesUnavailable')]:[]),
 ].join(' · '):t('taskQueryFailed');
 $('#taskHealthChecked').textContent=health.checkedAt?time(health.checkedAt):t('none');
 $('#taskRows').innerHTML=tasks.map(item=>`<tr><td><b>${esc(item.name)}</b><small>${esc(item.path||'\\')}</small></td><td><span class="pill ${stateClass(item.status)}">${esc(stateLabel(item.status==='failed'?'task-failed':item.status))}</span></td><td><code>${item.lastResult===null||item.lastResult===undefined?t('notConfigured'):esc(String(item.lastResult))}</code>${item.result?`<small>${esc(item.result)}</small>`:''}</td><td>${esc(time(item.lastRunAt))}</td><td>${esc(time(item.nextRunAt))}</td></tr>`).join('');if(!tasks.length)empty('taskRows',health.available?'noTasks':'taskQueryFailed',5);
}
function renderUsers(data){const rows=data.users||[];$('#userRows').innerHTML=rows.map(item=>`<tr><td>${esc(item.name||item.id)}</td><td>${esc(item.email)}</td><td>${esc(['admin','user'].includes(item.role)?t(item.role):item.role||t('unknown'))}</td><td>${count(item.accountCount)}</td><td>${esc(item.disabled===true?t('flagged'):item.disabled===false?t('notFlagged'):t('unknown'))}</td></tr>`).join('');if(!rows.length)empty('userRows','noUsers',5);}
function details(rows){return rows.map(([key,value])=>`<div><dt>${esc(t(key))}</dt><dd>${esc(value)}</dd></div>`).join('');}
function renderOrigin(){const data=sectionData.nodes?.value,server=latest?.server||{},health=data?.health;$('#healthState').className='pill '+(health?.ok===true?'ok':'warn');$('#healthState').textContent=health?.ok===true?t('responseReceived'):t('notRead');$('#originDetails').innerHTML=details([['hostname',server.hostname||t('unknown')],['address',location.origin],['instanceId',health?.instanceId||t('notDeclared')],['service',health?.service||t('notRead')],['uptime',Number.isFinite(server.uptimeSeconds)?`${(server.uptimeSeconds/3600).toFixed(1)} ${t('uptimeUnit')}`:t('unknown')],['memory',server.memory?.rss===undefined?t('unknown'):size(server.memory.rss)]]);}
function render(data){
 latest=data;$('#updatedAt').textContent=`${t('refreshed')} ${time(data.checkedAt)}`;
 const traffic=data.traffic||{},tunnel=data.tunnel||{},accounts=data.accounts||{},collector=data.collector||{},server=data.server||{};
 const samples=traffic.samples??traffic.requests,totalRequests=traffic.totalRequests??traffic.requests;
 $('#requestCount').textContent=samples===undefined||samples===null?t('notConfigured'):count(samples);
 $('#requestHint').textContent=totalRequests===undefined?t('notConfigured'):`${t('total')} ${count(totalRequests)} - P95 ${traffic.p95Ms??t('notConfigured')} ms`;
 if(!window.__trafficWired){$('#appTraffic').textContent=traffic.bytesIn===undefined||traffic.bytesOut===undefined?t('notConfigured'):size(traffic.bytesIn+traffic.bytesOut);$('#appTrafficHint').textContent=traffic.bytesIn===undefined||traffic.bytesOut===undefined?t('notConfigured'):`${t('sent')} ${size(traffic.bytesIn)} / ${t('received')} ${size(traffic.bytesOut)}`;}
 if(!window.__trafficWired){$('#tunnelUsage').textContent=tunnel.available?size(tunnel.usageBytes):t('notConfigured');$('#tunnelHint').textContent=tunnel.byteLimit?`${t('total')} ${size(tunnel.byteLimit)}`:t('notConfigured');}
 $('#accountCount').textContent=count(accounts.enabled);$('#accountHint').textContent=`${t('healthy')} ${count(accounts.healthy)} · ${t('attention')} ${count(accounts.attention)}`;
 $('#targetCount').textContent=count(data.queue?.targets);$('#activeCount').textContent=count(data.queue?.inFlight);
 $('#collectorCount').textContent=count(collector.total);$('#collectorHint').textContent=`${t('ready')} ${count(collector.ready)} · ${t('running')} ${count(collector.runtime?.active?.length)}`;
 $('#windowCount').textContent=count(server.openWindows?.length);$('#runtimeHint').textContent=`${t('headless')} ${count(server.backgroundBrowsers?.browsers)} · ${t('processes')} ${count(server.managedProcesses?.active)}`;
 $('#tunnelSource').textContent=tunnel.available?`${tunnel.provider} · ${tunnel.source}`:t('noTelemetry');$('#tunnelNotice').textContent=tunnel.available?`${t(tunnel.stale?'telemetryStale':'telemetryCurrent')} · ${t('requests')} ${count(tunnel.requests)} · ${t('activeConnections')} ${tunnel.activeConnections??t('unknown')}${tunnel.note?' · '+tunnel.note:''}`:tunnel.note||t('noTelemetry');
 renderCharts(data);renderReadiness();renderAccounts(data);renderCollectors(data);renderStates(data);renderQueue(data);renderUsers(data);renderOrigin();
}
function renderSection(name){
 const item=sectionData[name],data=item?.value;
 if(!data){const state=item?.busy?'loading':'notRead';if(name==='nodes')empty('nodeRows',state,6);if(name==='updates')$('#updateChannels').innerHTML=`<p class="notice" role="status">${esc(t(state))}</p>`;if(name==='logs'){empty('eventRows',state,4);$('#alertRows').innerHTML=`<p class="notice" role="status">${esc(t(state))}</p>`;}const error=$('#'+name+'Error');if(error)error.textContent=item?.error||'';return;}
 if(name==='nodes'){renderOrigin();const rows=[...(data.directory.servers||[])];const hostKey=row=>String(row.hostId||row.instanceId||'\uffff');rows.sort((a,b)=>hostKey(a).localeCompare(hostKey(b))||(Number(a.priority)||0)-(Number(b.priority)||0));const seen=new Set();$('#nodeRows').innerHTML=rows.map(row=>{const host=String(row.hostId||row.instanceId||'');const first=!!host&&!seen.has(host);if(host)seen.add(host);const hostCell=host?(first?'<b title="'+esc(host)+'">'+esc(row.hostId?host.slice(0,8):host.slice(-8))+'</b>':'<span class="muted" style="padding-left:1.2em">↳</span>'):'<span class="muted">未登记</span>';const region=[row.countryName||row.countryCode,row.region1,row.region2,row.region3].filter(Boolean).join(' · ')||t('unknown');const cfg=row.enabled===false?t('disabled'):t('enabled');return '<tr'+(row.enabled===false?' style="opacity:.55"':'')+'><td><b>'+esc(row.name||row.id)+'</b><small>'+esc(row.id)+'</small></td><td><code>'+esc(row.endpoint||t('unknown'))+'</code></td><td>'+hostCell+((!row.hostId&&row.instanceVolatile)?' <small style="color:var(--text-mute);font-size:11px">易变</small>':'')+'</td><td>'+esc(region)+'</td><td>'+count(row.priority)+'</td><td><span class="pill '+(row.enabled===false?'warn':'ok')+'">'+esc(cfg)+'</span></td></tr>';}).join('');if(!rows.length)empty('nodeRows','noDirectory',6);}
 if(name==='updates')$('#updateChannels').innerHTML=(data||[]).map(row=>`<article class="panel update-card"><h2>${esc(row.channel)}</h2>${row.error?`<p class="section-error">${esc(row.errorCode?t(row.errorCode):row.status?`${t('requestFailed')} (${row.status})`:row.error)}</p>`:!row.payload?`<p class="notice">${esc(t('notConfigured'))}</p>`:`<span class="pill warn">${esc(t('descriptorDeclared'))}</span><dl>${[['version',row.payload.version],['artifact',row.payload.artifact.file],['artifactBytes',count(row.payload.artifact.bytes)],['sha256',row.payload.artifact.sha256],['publishedAt',time(row.payload.publishedAt)]].map(([key,value])=>`<div><dt>${esc(t(key))}</dt><dd>${key==='sha256'?'<code>'+esc(value)+'</code>':esc(value)}</dd></div>`).join('')}</dl>${row.download?`<a href="${esc(row.download)}">${esc(t('download'))}</a>`:''}`}</article>`).join('');
 if(name==='logs'){
  const rows=data?.integration?.events||[];$('#eventRows').innerHTML=rows.map(row=>`<tr><td>${esc(time(row.occurredAt))}</td><td>${esc(row.type)}</td><td>${esc(stateLabel(row.state))}</td><td>${esc([row.subject?.type,row.subject?.id].filter(Boolean).join(' · ')||t('notConfigured'))}</td></tr>`).join('');if(!rows.length)empty('eventRows','noEvents',4);
  const alerts=data?.alerts?.alerts||[];$('#alertRows').innerHTML=alerts.map(row=>`<div class="status-row"><span><b>${esc(row.title||row.type||t('unknown'))}</b><small>${esc(row.text||'')}</small></span><span>${esc(time(row.ts))}</span></div>`).join('');if(!alerts.length)empty('alertRows','noAlerts');
 }
 const error=$('#'+name+'Error');if(error)error.textContent=item?.error||'';
}
function decodeDescriptor(envelope,channel){
 if(!envelope)return null;
 if(envelope.schema!==1||typeof envelope.payload!=='string'||!envelope.signature)throw Object.assign(Error(t('invalidDescriptor')),{code:'invalidDescriptor'});
 let payload;try{const encoded=envelope.payload.replace(/-/g,'+').replace(/_/g,'/'),bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Object.assign(Error(t('invalidDescriptor')),{code:'invalidDescriptor'});}
 if(payload.channel!==channel)throw Object.assign(Error(t('unsupportedChannel')),{code:'unsupportedChannel'});
 if(!/^\d+\.\d+\.\d+$/.test(payload.version)||typeof payload.artifact?.file!=='string'||!Number.isSafeInteger(payload.artifact.bytes)||payload.artifact.bytes<=0||!/^[a-f0-9]{64}$/.test(payload.artifact.sha256||''))throw Object.assign(Error(t('invalidDescriptor')),{code:'invalidDescriptor'});
 return payload;
}
async function loadSection(name,{force=false}={}){
 if(authorizationStopped||!['nodes','updates','logs'].includes(name))return;
 const previous=sectionData[name];if(previous?.busy||(!force&&previous?.at&&Date.now()-previous.at<30000))return;
 const item=sectionData[name]={...previous,busy:true,error:''},token=generation;
 renderSection(name);
 try{
  let value;if(name==='nodes'){const [directory,health]=await Promise.all([api('/api/admin/servers'),api('/api/client/health')]);if(!Array.isArray(directory?.servers)||health?.service!=='zanthos-operations'||health?.ok!==true)throw Error(t('requestFailed'));value={directory,health};}
  if(name==='logs'){const [integration,alerts]=await Promise.all([api('/api/integrations?limit=20'),api('/api/alerts')]);if(!Array.isArray(integration?.events)||!Array.isArray(alerts?.alerts))throw Error(t('requestFailed'));value={integration,alerts};}
  if(name==='updates')value=await Promise.all(['desktop-client','workstation','android-client','vietnam-client'].map(async channel=>{try{const envelope=await api('/api/client/updates/'+channel),payload=decodeDescriptor(envelope,channel);return {channel,payload,download:typeof envelope?.download==='string'&&envelope.download.startsWith('/api/client/updates/'+channel+'/download/')?envelope.download:null};}catch(error){if(error.status===401||error.status===403)throw error;return {channel,error:error.message||t('descriptorFailed'),errorCode:error.code,status:error.status};}}));
  if(token!==generation||authorizationStopped)return;item.value=value;item.at=Date.now();item.error='';
 }catch(error){if(token===generation&&!authorizationStopped)item.error=`${t('refreshFailed')} ${error.message||t('networkFailed')}`;}
 finally{item.busy=false;if(!authorizationStopped&&token===generation)renderSection(name);}
}
async function refresh({quiet=false,manual=false}={}){
 if(manual)consecutiveFailures=0;
 if(busy||authorizationStopped)return;
 busy=true;const token=generation;$('#refresh').disabled=true;
 let lastError=null;
 for(let attempt=1;attempt<=3;attempt++){
  try{
   const data=await api('/api/server-console');
   if(token!==generation||authorizationStopped)return;
   try{const q=await api('/api/admin/collection-queue');if(q?.queue)data.queue=q.queue;}catch{}
    if(data?.degraded===true||data?.code==='SERVER_CONSOLE_DEGRADED'){
      snapshotAvailable=false;
      $('#dataNotice').hidden=false;$('#dataNotice').classList.remove('error');
      $('#dataNotice').textContent='服务端监控降级：采集活动中，暂不展示实时数据；请稍后刷新。';
      $('#liveState').className='live warn';$('#liveState span').textContent='降级';
      return;
    }
   const missing=[];
   if(!data||!data.server)missing.push('server');
   if(!data||!data.accounts||!Array.isArray(data.accounts.items))missing.push('accounts.items');
   if(!data||!data.collector)missing.push('collector');
   if(missing.length)throw Object.assign(Error('字段失败: '+missing.join(', ')),{fields:missing});
   data.traffic=data.traffic||{};data.queue=data.queue||{targets:0,inFlight:0,items:[],platforms:{}};
   const collector=data.collector,acct=collector.accounts;
   collector.accounts=Array.isArray(acct)?acct:[];
   collector.count=collector.count??(typeof acct==='number'?acct:0);
   collector.exits=Array.isArray(collector.exits)?collector.exits:[];
   consecutiveFailures=0;
   snapshotAvailable=true;
   await refreshReadiness(manual);
   render(data);
   $('#dataNotice').hidden=true;
   $('#liveState').className='live ready';
   $('#liveState span').textContent=t('responseReceived');
   return;
  }catch(error){
   lastError=error;
   consecutiveFailures++;
   if(authorizationStopped||token!==generation)return;
   if(attempt<3){
    $('#dataNotice').hidden=true;
    $('#liveState').className='live warn';
    $('#liveState span').textContent='重试中('+attempt+'/3)';
    await new Promise(resolve=>setTimeout(resolve,[1000,2000][attempt-1]||2000));
    continue;
   }
   snapshotAvailable=false;enableManagement();
   $('#liveState').className='live off';
   $('#liveState span').textContent=t('readFailed');
   const detail=(error.status?'HTTP '+error.status+' ':'')+(error.fields?'字段 '+error.fields.join('/')+' ':'')+(error.message||t('networkFailed'));
   $('#dataNotice').hidden=false;
   $('#dataNotice').classList.add('error');
   $('#dataNotice').textContent=t('refreshFailed')+' '+detail;
   if(!quiet)toast(t('refreshFailed')+' '+detail);
   let last=0;try{last=Number(sessionStorage.getItem('console-last-reload')||0);}catch{}
   if(Date.now()-last>60000){try{sessionStorage.setItem('console-last-reload',String(Date.now()));}catch{};setTimeout(()=>location.reload(),2000);}
  }
 }
}

const navigation=createSectionNavigation({root:$('.section-nav'),defaultSection:'nodes',onChange:name=>{
 $('#refresh').hidden=name==='nodes';
 for(const button of $$('[data-section-target]')){if(button.dataset.sectionTarget===name)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}
 if(latest){renderCharts(latest);requestAnimationFrame(()=>Object.values(charts).forEach(item=>item.resize()));}loadSection(name);
}});
function syncCollectorPlatform(){const form=$('#collectorForm'),weibo=form.elements.platform.value==='weibo';for(const option of form.elements.platform.options)option.textContent=platformName(option.value);$('#weiboCollectorNote').textContent=weiboText().note;$('#weiboCollectorNote').hidden=!weibo;form.elements.credential.closest('label').hidden=weibo;if(weibo){form.elements.credential.value='';form.elements.locale.value='zh-CN';form.elements.timezone.value='Asia/Shanghai';}}
function applyLanguage(){
 document.documentElement.lang=lang==='en'?'en':'zh-CN';document.title=t('brand');$('#language').value=lang;localStorage.setItem(serverLanguageKey,lang);
 for(const node of $$('[data-i18n]'))node.textContent=t(node.dataset.i18n);
 for(const [attribute,key] of [['placeholder','i18nPlaceholder'],['title','i18nTitle'],['aria-label','i18nAriaLabel']])for(const node of $$('[data-'+key.replace(/[A-Z]/g,char=>'-'+char.toLowerCase())+']')){const id=node.dataset[key];if(lang==='zh'&&!node.dataset['original'+key])node.dataset['original'+key]=node.getAttribute(attribute)||'';node.setAttribute(attribute,lang==='en'?en[id]||id:node.dataset['original'+key]||staticZh.get(id)||zh[id]||id);if(attribute==='title')node.setAttribute('aria-label',node.getAttribute(attribute));}
 $('#theme').textContent=t(document.documentElement.dataset.theme==='light'?'darkTheme':'lightTheme');syncCollectorPlatform();if(latest)render(latest);for(const name of Object.keys(sectionData))renderSection(name);if(authorizationStopped){$('#liveState span').textContent=t('readFailed');$('#accessReason').textContent=t(authorizationStatus===401?'loginExpired':'forbidden');}else if(latest&&snapshotAvailable)$('#liveState span').textContent=t('responseReceived');
}
function applyTheme(theme){document.documentElement.dataset.theme=theme==='light'?'light':'dark';localStorage.setItem(themeKey,document.documentElement.dataset.theme);$('#theme').textContent=t(theme==='light'?'darkTheme':'lightTheme');if(latest)renderCharts(latest);}
$('#theme').addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='light'?'dark':'light'));$('#language').addEventListener('change',()=>{lang=$('#language').value==='en'?'en':'zh';localStorage.setItem(languageKey,lang);applyLanguage();});
$('#refresh').addEventListener('click',()=>{refresh({manual:true});loadSection(navigation.current,{force:true});});$('#accountSearch').addEventListener('input',()=>latest&&renderAccounts(latest));
for(const button of $$('[data-go-section]'))button.addEventListener('click',()=>navigation.activate(button.dataset.goSection));for(const button of $$('[data-refresh-section]'))button.addEventListener('click',()=>loadSection(button.dataset.refreshSection,{force:true}));
$('#nodeCheck').addEventListener('click',()=>loadSection('nodes',{force:true}));async function checkOrigin(){
 const box=$('#originCheckResult');
 const show=(kind,text,title)=>{if(!box)return;box.hidden=false;box.className='pill '+kind;box.textContent=text;box.title=title||text;};
 try{
  const [h,d]=await Promise.all([api('/api/client/health'),api('/api/admin/servers')]);
  const entries=Array.isArray(d?.servers)?d.servers:[];
  const current=String(location.origin||'').replace(/\/$/,'');
  const entry=entries.find(row=>String(row.endpoint||'').replace(/\/$/,'')===current);
  const expectedHost=String(entry?.hostId||''),actualHost=String(h?.hostId||'');
  const expectedInstance=String(entry?.instanceId||''),actualInstance=String(h?.instanceId||'');
  let mode='none',expected='',actual='',volatile=false;
  if(expectedHost&&actualHost){mode='host';expected=expectedHost;actual=actualHost;}
  else if(expectedInstance&&actualInstance){mode='instance';expected=expectedInstance;actual=actualInstance;volatile=!!(entry?.instanceVolatile===1||entry?.instanceVolatile===true||entry?.instanceVolatile==='1');}
  const match=!!expected&&!!actual&&expected===actual;
  console.info('[origin-check] hostId expected='+expectedHost+' actual='+actualHost+' instanceId expected='+expectedInstance+' actual='+actualInstance+' mode='+mode+' match='+match);
  if(!entry){show('warn','无法核对：目录未登记该地址（endpoint）','目录中没有 '+current+' 对应的条目；不要判定为一致');return;}
  if(!expected||!actual){show('warn','无法核对：登记与实际都缺少 hostId/instanceId','需要 hostId 或 instanceId 才能核对；不要判定为一致');return;}
  if(match){const label=mode==='host'?actual.slice(0,8):actual.slice(-8);const checkedAt=new Date().toLocaleTimeString('zh-CN',{hour12:false});show('ok','主机身份一致 · '+label+' · '+checkedAt,'mode='+mode+' 完整值='+actual+' 核对时间='+new Date().toLocaleString('zh-CN',{hour12:false}));return;}
  if(mode==='host'){show('bad','主机身份不一致：登记 '+expected.slice(0,8)+' / 实际 '+actual.slice(0,8),'可能原因：隧道切到别的节点 / 目录条目过期 / 另一台在应答该域名。expected='+expected+' actual='+actual);return;}
  if(volatile){show('warn','实例标识已变化（该入口标注为易变），仅供参考','该入口没有 hostId，只能按易变的 instanceId 比对');return;}
  show('bad','主机身份不一致：登记 '+expected.slice(-8)+' / 实际 '+actual.slice(-8),'可能原因：隧道切到别的节点 / 目录条目过期 / 另一台在应答该域名。expected='+expected+' actual='+actual);
 }catch(error){console.info('[origin-check] expected= actual= match=false error='+String(error?.message||error));show('warn','无法核对（'+String(error?.status?'HTTP '+error.status:error?.message||'请求失败')+'）');}
}

$('#nodeCheck').addEventListener('click',()=>loadSection('nodes',{force:true}));$('#originCheck').addEventListener('click',()=>{loadSection('nodes',{force:true});$('#originPanel').scrollIntoView({block:'center'});void checkOrigin();});$('#trafficRefresh').addEventListener('click',()=>refresh());
$('#addCollector').addEventListener('click',()=>{if(!snapshotAvailable||authorizationStopped)return;if(!latest?.collector.exits?.some(item=>item.enabled))return toast(t('configureEgress'));$('#formError').textContent='';$('#collectorDialog').showModal();});
$('#collectorForm [name=platform]').addEventListener('change',syncCollectorPlatform);for(const button of $$('#collectorDialog button[value=cancel]'))button.addEventListener('click',()=>$('#collectorDialog').close());
$('#collectorForm').addEventListener('submit',async event=>{
 event.preventDefault();if(event.submitter?.value==='cancel'){$('#collectorDialog').close();return;}if(!snapshotAvailable||authorizationStopped)return;
 const form=event.currentTarget,payload=Object.fromEntries(new FormData(form)),option=$('#exitSelect').selectedOptions[0];payload.nodeId=option?.dataset.node||'';payload.enabled=true;if(payload.platform==='weibo')payload.credential='';
 try{$('#saveCollector').disabled=true;await api('/api/admin/collector-accounts',{method:'POST',body:JSON.stringify(payload)});$('#collectorDialog').close();form.reset();syncCollectorPlatform();toast(t('collectorAdded'));await refresh();}catch(error){$('#formError').textContent=error.message;}finally{enableManagement();}
});
$('#collectorRows').addEventListener('click',async event=>{
 const button=event.target.closest('button[data-action]');if(!button||!snapshotAvailable||authorizationStopped)return;const id=button.dataset.id;button.disabled=true;
 try{if(button.dataset.action==='delete'){if(!confirm(t('deleteConfirm')))return;await api(`/api/admin/collector-accounts/${encodeURIComponent(id)}`,{method:'DELETE'});toast(t('collectorDeleted'));}else if(button.dataset.action==='login'){await collectorLogin.open(latest.collector.accounts.find(item=>item.id===id));}else{await api(`/api/admin/collector-accounts/${encodeURIComponent(id)}/resume`,{method:'POST',body:'{}'});toast(t('collectorResumed'));}await refresh();}catch(error){toast(error.message);}finally{enableManagement();}
});
$('#closeWindows').addEventListener('click',async()=>{
 if(!snapshotAvailable||authorizationStopped)return;
 const supported=(latest?.server.openWindows||[]).filter(item=>item.platform!=='youtube');$('#closeWindows').disabled=true;
 const results=await Promise.allSettled(supported.map(item=>api(`/api/creator/${encodeURIComponent(item.platform)}/verification`,{method:'DELETE'})));
 if(!authorizationStopped){toast(results.some(row=>row.status==='rejected')?t('windowsPartial'):t(supported.length?'windowsClosed':'noCloseWindows'));await refresh();enableManagement();}
});
addEventListener('resize',()=>Object.values(charts).forEach(item=>item.resize()),{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!authorizationStopped){refresh({quiet:true});loadSection(navigation.current);}});
function schedulePoll(){clearTimeout(pollTimer);if(authorizationStopped)return;pollTimer=setTimeout(async()=>{if(!document.hidden){await refresh({quiet:true});await loadSection(navigation.current);}schedulePoll();},3000);}
addEventListener('pagehide',()=>{clearTimeout(pollTimer);authController.abort();navigation.dispose();Object.values(charts).forEach(item=>item.dispose());});
applyTheme(localStorage.getItem(themeKey)||'dark');applyLanguage();enableManagement();refresh().finally(()=>{loadSection(navigation.current);schedulePoll();});
