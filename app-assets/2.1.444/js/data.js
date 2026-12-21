import {getClientTheme} from './ui-preferences.js';
/**
 * 数据加载层 —— 从后端拉取引导数据并填充全局状态 S。
 *
 * loadAll() 完成后会触发 onDataChanged 回调（由 app.js 注入为「重绘流水线」），
 * 这样数据层不需要知道「谁来渲染」，渲染逻辑与数据加载解耦。
 */

import { api } from './api.js';
import {inspectCollectionEvidence, platformCredentialEvidence} from './account-evidence.js';
import { S } from './state.js';
import { $n, fmtTime, toast } from './util.js';
import { isRuntimeRecovering, markRuntimeReady, recoveryError, reportRuntimeFailure } from './runtime-recovery.js';
import {intervalLabel} from './poll-interval.js';
import {allowDisplayRefresh} from './refresh-throttle.js';
import {initializeCustomerWorkspace,acceptCustomerBootstrap,workspaceGeneration,assertWorkspaceGeneration} from './customer-workspace.js';
import {availabilityAvailable,availabilityInline} from './availability.js';

/** 数据变化后的回调（app.js 注入：applyTheme + render + renderSyncLine） */
let onDataChanged = () => {};
export function setOnDataChanged(fn) {
  onDataChanged = fn;
}

export function applyTheme() {
  const t = getClientTheme() || S.boot?.settings?.theme || 'dark';
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0b1120' : '#f3f6fb');
}

export function renderSyncLine() {
  const s = S.boot?.scheduler;
  const sum = S.boot?.summary;
  const line=$n('syncLine');
  if(line&&(S.workspace?.role==='user'||S.boot?.viewer?.role==='user')){line.textContent='';line.hidden=true;return;}
  if(line)line.hidden=false;
  if(S.boot&&!availabilityAvailable(S.boot,'scheduler')){
    $n('syncLine').innerHTML=availabilityInline(S.boot,'scheduler','调度状态',{permission:true});
    return;
  }
  if (!s) return;
  const next = s.nextRunAt ? Math.max(0, Math.round((s.nextRunAt - Date.now()) / 1000)) : 0;
  const mm = String(Math.floor(next / 60)).padStart(2, '0');
  const ss = String(next % 60).padStart(2, '0');
  const stale = sum?.stale ? ` · <span class="up">${sum.stale} 个账号数据过期</span>` : '';
  $n('syncLine').innerHTML = `上次检测 ${fmtTime(s.lastRunAt)} · 下次 ${mm}:${ss} 后 · ${intervalLabel(s)}${stale}`;
}

/** 拉取服务器引导数据与历史快照，填充 S 后触发重绘 */
let activeLoad = null;
let fullRequestEpoch = 0;
let appliedFullEpoch = 0;
let readVersion = 0;
let fullVersion = 0;
const platformRequests = new Map();
const appliedPlatforms = new Map();
const accountRequests = new Map();
const appliedAccounts = new Map();
const loggedPlatformEvidence = new Map();
function sharedVaultRead(){
  return Promise.resolve({state:'unavailable',source:'server-native',sessions:[]});
}
export function loadAll({fresh=false,generation}={}) {
  if(generation!==undefined)assertWorkspaceGeneration(generation);
  if (!fresh && activeLoad) return activeLoad;
  // A post-mutation read starts now; a pre-mutation request must neither delay
  // it nor apply its stale rows after the new read has completed.
  const epoch=++fullRequestEpoch;
  const version=++readVersion;
  if(fresh)fullVersion=version;
  const run=fetchAll({fresh,generation,epoch,version}).finally(()=>{
    if(activeLoad===run)activeLoad=null;
  });
  activeLoad=run;
  return run;
}

/** All successful destructive actions use one authoritative workspace refresh. */
export async function refreshAllAfterMutation({generation=workspaceGeneration(),successMessage='操作已完成'}={}) {
  try{
    if(!allowDisplayRefresh()){toast(successMessage);return true;}
    let applied=await loadAll({fresh:true,generation});
    // Another successful mutation may have superseded this full read.
    while(applied===false&&activeLoad)applied=await activeLoad;
    assertWorkspaceGeneration(generation);
    if(applied===false&&appliedFullEpoch!==fullRequestEpoch)throw Error('REFRESH_SUPERSEDED');
    toast(successMessage);
    return true;
  }catch(error){
    if(error?.code!=='WORKSPACE_CHANGED')toast(successMessage+'，全量刷新未完成，请点击顶部刷新重试');
    return false;
  }
}

function newerPlatforms(version,generation) {
  return [...appliedPlatforms].filter(([,applied])=>applied.version>version&&applied.generation===generation)
    .map(([platform])=>platform);
}

function newerAccounts(version,generation,platform) {
  return [...appliedAccounts].filter(([,applied])=>applied.version>version&&applied.generation===generation
    &&(platform===undefined||applied.platform===platform));
}

function replacePlatformRows(current, incoming, platform, key) {
  const replacements=new Map(incoming.map(row=>[row[key],row]));
  const merged=[];
  for(const row of current){
    if(row.platform!==platform){merged.push(row);continue;}
    const replacement=replacements.get(row[key]);
    if(replacement){merged.push(replacement);replacements.delete(row[key]);}
  }
  return merged.concat([...replacements.values()]);
}

function mergePlatformBoot(previous, incoming, platform) {
  const chartHistory={...previous.chartHistory};
  for(const account of previous.accounts)if(account.platform===platform)delete chartHistory[account.id];
  const platformCredentials={...previous.platformCredentials};
  delete platformCredentials[platform];
  if(incoming.platformCredentials?.[platform])platformCredentials[platform]=incoming.platformCredentials[platform];
  return {...previous,accounts:replacePlatformRows(previous.accounts,incoming.accounts,platform,'id'),
    credentials:replacePlatformRows(previous.credentials,incoming.credentials,platform,'platform'),
    platformCredentials,chartHistory:{...chartHistory,...incoming.chartHistory}};
}

function mergeAccountBoot(previous,incoming,platform,id,{credentials=true}={}) {
  const replacement=incoming.accounts.find(row=>row.id===id&&row.platform===platform);
  if(!replacement||!previous.accounts.some(row=>row.id===id&&row.platform===platform))return previous;
  const merged={...previous,accounts:previous.accounts.map(row=>row.id===id?replacement:row),
    chartHistory:{...previous.chartHistory,[id]:incoming.chartHistory[id]}};
  if(!credentials)return merged;
  const platformCredentials={...merged.platformCredentials};
  delete platformCredentials[platform];
  if(incoming.platformCredentials?.[platform])platformCredentials[platform]=incoming.platformCredentials[platform];
  return {...merged,platformCredentials,credentials:replacePlatformRows(merged.credentials,incoming.credentials,platform,'platform')};
}

function preserveNewerAccounts(boot,version,generation,platform) {
  for(const [id,entry] of newerAccounts(version,generation,platform))
    boot=mergeAccountBoot(boot,platformSlice(S.boot,entry.platform),entry.platform,id);
  return boot;
}

function mergePlatformVault(previous, incoming, platform) {
  const prior=previous||{state:'unavailable',sessions:[]};
  const current=incoming||{state:'unavailable',sessions:[]};
  const platformStates={...prior.platformStates};
  const state=current.platformStates?.[platform]??current.state;
  if(state===prior.state)delete platformStates[platform];
  else platformStates[platform]=state;
  const result={state:prior.state,sessions:replacePlatformRows(prior.sessions,current.sessions.filter(row=>row.platform===platform),platform,'platform')};
  if(Object.keys(platformStates).length)result.platformStates=platformStates;
  return result;
}

function platformSlice(boot,platform) {
  const accounts=boot.accounts.filter(account=>account.platform===platform);
  return {accounts,credentials:boot.credentials.filter(row=>row.platform===platform),
    chartHistory:Object.fromEntries(accounts.map(({id})=>[id,boot.chartHistory[id]])),
    platformCredentials:boot.platformCredentials};
}

async function readPlatformPayload(raw,platform,accountId) {
  if(raw?.scope!=='platform'||raw.platform!==platform||raw.accountId!==accountId)throw Error('PLATFORM_REFRESH_SCOPE_MISMATCH');
  if(raw.encoding===undefined)return raw;
  if(raw.encoding!=='gzip+base64'||typeof raw.data!=='string')throw Error('PLATFORM_REFRESH_ENCODING_INVALID');
  const bytes=Uint8Array.from(atob(raw.data),character=>character.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}

function checkPlatformPayload(data,platform,boot,accountId) {
  const ids=new Set();
  const otherAccounts=new Set(boot.accounts.filter(row=>row.platform!==platform).map(row=>row.id));
  const viewer=boot.viewer;
  if(data?.scope!=='platform'||data.platform!==platform||data.accountId!==accountId||
    (viewer&&(!data.viewer||['id','sessionId','role'].some(key=>data.viewer[key]!==viewer[key])))||
    (data.market!==null&&data.market!==S.workspace.market)||
    !Array.isArray(data.accounts)||!Array.isArray(data.credentials)||
    !data.chartHistory||typeof data.chartHistory!=='object'||Array.isArray(data.chartHistory)||
    data.credentials.length>1||data.credentials.some(row=>row?.platform!==platform)||
    data.platformCredentials&&Object.keys(data.platformCredentials).some(key=>key!==platform))
    throw Error('PLATFORM_REFRESH_PAYLOAD_INVALID');
  for(const account of data.accounts){
    if(account?.platform!==platform||typeof account.id!=='string'||!account.id||
      ids.has(account.id)||otherAccounts.has(account.id)||!Object.hasOwn(data.chartHistory,account.id)||
      !Array.isArray(data.chartHistory[account.id]))throw Error('PLATFORM_REFRESH_ACCOUNT_INVALID');
    ids.add(account.id);
  }
  if(Object.keys(data.chartHistory).length!==ids.size)throw Error('PLATFORM_REFRESH_HISTORY_INVALID');
  if(accountId!==undefined&&(ids.size!==1||!ids.has(accountId)))throw Error('PLATFORM_REFRESH_ACCOUNT_INVALID');
}

/** Read authoritative post-operation state without replacing workspace-wide data. */
export async function loadPlatform(platform,{generation=workspaceGeneration(),accountId}={}) {
  assertWorkspaceGeneration(generation);
  if(!S.boot?.platforms?.some(row=>row.key===platform))return loadAll({fresh:true,generation});
  const version=++readVersion;
  const requests=accountId===undefined?platformRequests:accountRequests;
  const requestKey=accountId??platform;
  requests.set(requestKey,version);
  const current=()=>requests.get(requestKey)===version&&fullVersion<version
    &&(accountId===undefined||!(appliedPlatforms.get(platform)?.version>version));
  let data,evidence;
  try{
    [data,evidence]=await Promise.all([
      api('/api/bootstrap?'+new URLSearchParams({platform,...(accountId!==undefined?{accountId}:{})}),
        {reportRecovery:false}).then(raw=>readPlatformPayload(raw,platform,accountId)),
      sharedVaultRead(generation),
    ]);
    assertWorkspaceGeneration(generation);
    if(!current())return;
    checkPlatformPayload(data,platform,S.boot,accountId);
  }catch(error){
    assertWorkspaceGeneration(generation);
    if(!current())return;
    console.warn('[platform-refresh] scoped read failed; using one full refresh',platform,error.code||error.status||error.message);
    return loadAll({fresh:true,generation});
  }

  const latestEvidence=!newerAccounts(version,generation,platform).length;
  const boot=accountId===undefined
    ? preserveNewerAccounts(mergePlatformBoot(S.boot,data,platform),version,generation,platform)
    : mergeAccountBoot(S.boot,data,platform,accountId,{credentials:latestEvidence});
  const localCredentialEvidence=latestEvidence?mergePlatformVault(S.localCredentialEvidence,evidence,platform):S.localCredentialEvidence;
  if(accountId===undefined)appliedPlatforms.set(platform,{version,generation});
  else appliedAccounts.set(accountId,{version,generation,platform});
  assignBootstrap(boot,localCredentialEvidence);
  logPlatformEvidence(boot,S.creds,localCredentialEvidence);
  onDataChanged({platform,recovering:isRuntimeRecovering()});
}

async function fetchAll({fresh=false,generation:expectedGeneration,epoch,version}) {
  await initializeCustomerWorkspace();
  const generation=expectedGeneration??workspaceGeneration();
  assertWorkspaceGeneration(generation);
  const current=()=>epoch===fullRequestEpoch;
  if(!current())return false;
  try{
  // 一次请求携带摘要、登录态元信息及每个图表最近 120 个点。
  let [boot, localCredentialEvidence] = await Promise.all([
    api(fresh?'/api/bootstrap?fresh=1':'/api/bootstrap',{cache:'no-store',reportRecovery:false}),
    sharedVaultRead(generation),
  ]);
  assertWorkspaceGeneration(generation);
  if(!current())return false;
  if (!Array.isArray(boot?.accounts) || !Array.isArray(boot?.groups)
    || !Array.isArray(boot?.credentials) || !boot?.chartHistory || typeof boot.chartHistory !== 'object'
    || Array.isArray(boot.chartHistory) || Object.values(boot.chartHistory).some(rows => !Array.isArray(rows))) {
    const error = recoveryError();
    throw error;
  }
  // WORK-QUEUE A1：管理员 bootstrap 不再带 chartHistory，按需补取后再进渲染/合并。
  if(boot?.viewer?.role==='admin'&&(!boot.chartHistory||Object.keys(boot.chartHistory).length===0)){
    const chart=await api('/api/chart-history',{reportRecovery:false});
    if(!chart?.chartHistory||typeof chart.chartHistory!=='object'||Array.isArray(chart.chartHistory))throw recoveryError();
    boot={...boot,chartHistory:chart.chartHistory};
    assertWorkspaceGeneration(generation);
  }
  assertWorkspaceGeneration(generation);
  if(!current())return false;
  await acceptCustomerBootstrap(boot);assertWorkspaceGeneration(generation);
  if(!current())return false;
  // Keep scopes already committed after this full request started. A slow
  // bootstrap can still apply groups and the data from other platforms.
  for(const platform of newerPlatforms(version,generation)){
    boot=mergePlatformBoot(boot,platformSlice(S.boot,platform),platform);
    localCredentialEvidence=mergePlatformVault(localCredentialEvidence,S.localCredentialEvidence,platform);
  }
  for(const [,entry] of newerAccounts(version,generation))
    localCredentialEvidence=mergePlatformVault(localCredentialEvidence,S.localCredentialEvidence,entry.platform);
  boot=preserveNewerAccounts(boot,version,generation);
  fullVersion=version;
  appliedFullEpoch=epoch;
  const recovering = isRuntimeRecovering();
  assignBootstrap(boot,localCredentialEvidence);
  if (S.groupId && !(boot.groups || []).some(g => g.id === S.groupId)) S.groupId = null;
  logPlatformEvidence(boot,S.creds,localCredentialEvidence);
  onDataChanged({ recovering });
  markRuntimeReady();
  return true;
  }catch(error){
    assertWorkspaceGeneration(generation);
    if(!current())return false;
    if(error?.recovering)reportRuntimeFailure(error);
    throw error;
  }
}

function assignBootstrap(boot,localCredentialEvidence) {
  S.boot=boot;
  S.creds=Object.fromEntries(boot.credentials.map(row=>[row.platform,row]));
  S.histMap=boot.chartHistory;
  S.localCredentialEvidence=localCredentialEvidence;
  if(appliedAccounts.size){
    const ids=new Set(boot.accounts.map(row=>row.id));
    for(const id of appliedAccounts.keys())if(!ids.has(id)){appliedAccounts.delete(id);accountRequests.delete(id);}
  }
}

function logPlatformEvidence(boot, creds, localCredentialEvidence) {
  if (S.tab === 'self') {
    const now = Date.now();
    for (const {key: platform} of boot.platforms || []) {
      const accounts = boot.accounts.filter(account => account.platform === platform && account.enabled !== false);
      const credential = platformCredentialEvidence({platform, accounts, shared: creds[platform],
        synced: boot.platformCredentials?.[platform], local: localCredentialEvidence, now});
      const states = accounts.map(account => {
        const {state, code, coverage, missing} = inspectCollectionEvidence(account, now);
        return {state, code, coverage, missing};
      });
      const record = JSON.stringify({platform, proof: credential.source, credential: credential.state,
        checkedAt: credential.checkedAt, states});
      if (loggedPlatformEvidence.get(platform) !== record) {
        loggedPlatformEvidence.set(platform, record);
        console.info('[account-evidence] ' + record);
      }
    }
  }
}
