import {isMobileClient,getLanguage,getClientTheme} from './ui-preferences.js';
/** 只在软件弹窗展示官方二维码，手机确认后自动保存登录状态。 */
import {createVerificationCodeForm} from './verification-code.js';
import {createOfficialVerification} from './official-verification.js';
import { api } from './api.js';
import { S, platOf } from './state.js';
import { $n, toast } from './util.js';
import { loadAll } from './data.js';
import { loginRecovery } from './login-recovery.js';
import { createQrRotation } from './qr-rotation.js';
import {createQrRefreshHealth} from './qr-refresh-health.js';
import {prepareQrImageData, applyQrImagePresentation} from './qr-image-normalizer.js';

let qrPollTimer = null;
let qrSessionId = null;
let generation = 0;
let qrRotation = null;
let qrHealth = null;
let qrScope = null;
let qrImageFreshnessTimer=null;
let codeForm=null;
let officialVerification=null;
let starting=null;
let closing=Promise.resolve();
const warmed=new Map();
const automaticallyWarmed=new Set();
export function warmQrLogin(platform,accountId='self',{explicit=false}={}){
  if(isMobileClient||!['douyin','kuaishou','xiaohongshu','channels'].includes(platform))return;
  const key=JSON.stringify([platform,accountId,getLanguage(),getClientTheme()]);
  if(!explicit&&automaticallyWarmed.has(key))return;
  if(Date.now()-(warmed.get(key)||0)<30000)return;
  warmed.set(key,Date.now());
  if(!explicit)automaticallyWarmed.add(key);
  void api('/api/qr-auth/warm',{method:'POST',body:JSON.stringify({platform,accountId,language:getLanguage(),theme:getClientTheme(),explicit})}).catch(()=>warmed.delete(key));
}
const pendingKey='monitor-pending-official-login';
function remembered(){try{return JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch{return null;}}
function remember(value){try{if(value)sessionStorage.setItem(pendingKey,JSON.stringify(value));else sessionStorage.removeItem(pendingKey);}catch{}}
export async function restoreQrLogin(){
  if(isMobileClient||qrScope||$n('qrModal')?.classList.contains('open'))return;
  const current=generation,saved=remembered();
  if(!(['xiaohongshu','douyin','channels','tiktok'].includes(saved?.platform)||saved?.platform==='kuaishou'&&saved.accountId==='self')||typeof saved.id!=='string'||!saved.id.startsWith(saved.platform+'-flow-'))return;
  if(saved.accountId!=='self'&&!S.boot?.accounts?.some(a=>a.id===saved.accountId&&a.platform===saved.platform)){remember(null);return;}
  try{const state=await api(`/api/qr-auth/${saved.id}`);
    // A delayed restoration must never replace a newer user action or erase its recovery record.
    if(current!==generation||qrScope||remembered()?.id!==saved.id)return;
    if(!['pending','success'].includes(state.status)){remember(null);return;}
    qrSessionId=saved.id;qrScope={platform:saved.platform,accountId:saved.accountId};
    await startQrLogin(saved.platform,saved.accountId,true,false,saved.resumeSaved===true);
  }catch{/* A transient connection loss must not cancel the official window. */}
}

function showImage(data) {
  clearTimeout(qrImageFreshnessTimer);qrImageFreshnessTimer=null;
  const image = $n('qrImage');
  image.hidden = !data;
  if (data) {
    if (image.getAttribute('src') !== data) {
      image.src = data;
      void prepareQrImageData(data,{platform:qrScope?.platform}).then((presentation)=>applyQrImagePresentation(image,presentation)).catch(()=>{});
    }
  } else image.removeAttribute('src');
  $n('qrPlaceholder').hidden = !!data;
  if(data)qrImageFreshnessTimer=setTimeout(()=>{
    showImage(null);$n('qrPlaceholder').textContent='正在重新确认二维码…';
  },5000);
}

function clearChoices() {
  const choices = $n('qrAccountChoices');
  choices.replaceChildren();
  choices.hidden = true;
  document.querySelector('.qr-code-box').hidden = false;
}

export function startQrLogin(platform, accountId, refresh = false, prepareBeforeOpen = false, resumeSaved = false, replaceSaved = false) {
 const previous=starting;
 const job=startQrLoginRequest(platform,accountId,refresh,prepareBeforeOpen,resumeSaved,replaceSaved,previous);
 starting=job;void job.finally(()=>{if(starting===job)starting=null;}).catch(()=>{});return job;
}
async function startQrLoginRequest(platform, accountId, refresh, prepareBeforeOpen, resumeSaved, replaceSaved, previousStart) {
  if(isMobileClient)return;
  accountId = accountId === undefined ? S.editingId || 'self' : accountId;
  if (!accountId) { toast('请先保存账号，再扫码登录'); return; }
  const personalPage=accountId==='self'||resumeSaved;
  const officialWindowOnly=platform==='tiktok'&&personalPage;
  const sameScope=qrScope?.platform===platform&&qrScope?.accountId===accountId;
  const previousSessionId = !replaceSaved&&sameScope&&(refresh||platform==='xiaohongshu') ? qrSessionId : null;
  const previousHealth=refresh?qrHealth:null;
  cleanupQrSession(!!previousSessionId);
  qrSessionId = previousSessionId;
  qrScope={platform,accountId};
  let health=qrHealth=previousHealth||createQrRefreshHealth();
  if(platform==='xiaohongshu')health.update({status:'pending',sessionProtected:true});
  const current = generation;
  const active = () => current === generation;
  const label = platOf(platform).label || platform;
  $n('qrModalTitle').textContent = officialWindowOnly?'TikTok 官方登录':resumeSaved?label+'本人安全验证':`扫码登录${label}${accountId==='self'?'（本人账号）':''}`;
  const douyinIcon=$n('qrDouyinIcon');if(douyinIcon)douyinIcon.hidden=platform!=='douyin';
  $n('qrTip').textContent=officialWindowOnly?'请在已打开的 TikTok 官方窗口完成登录。':platform==='channels'?'使用微信扫一扫登录视频号助手，选择本人运营的视频号，确认后自动保存登录状态。':`使用${label}手机应用扫一扫，确认后自动保存登录状态。`;
  let lifecycle=$n('qrLoginLifecycle');
  if(!lifecycle){lifecycle=document.createElement('p');lifecycle.id='qrLoginLifecycle';lifecycle.className='hint';$n('qrStatus').after(lifecycle);}
  lifecycle.textContent=['douyin','kuaishou'].includes(platform)
    ? (platform==='kuaishou'?'会员数据需要有效登录。超粉团另需有效原生授权，网页扫码成功不代表超粉授权已恢复。':'会员数据需要有效登录。扫码账号仅用于读取数据，不会更换监测目标。')
    : platform === 'xiaohongshu' ? '小红书平台要求有效登录后查看精确粉丝数，无需会员。二维码由静音后台浏览器加载，只在运营站显示；扫码及安全验证期间保留原会话，成功后自动保存。' : '';
  $n('qrOfficialWindow')?.remove();
  $n('qrStatus').textContent = replaceSaved?'正在退出旧登录并准备新二维码…':resumeSaved&&platform==='xiaohongshu'?'正在加载官方安全验证…':'正在加载官方二维码…';
  $n('qrPlaceholder').textContent = '二维码加载中…';
  showImage(null);
  const manualRefresh=$n('qrRefreshBtn'),refreshStatus=$n('qrRefreshStatus');
  manualRefresh.textContent='重试二维码';
  const renderRefresh=()=>{manualRefresh.hidden=!health.manualAvailable;manualRefresh.disabled=!health.manualAvailable;manualRefresh.onclick=health.manualAvailable?()=>{health.manualRetry();void startQrLogin(platform,accountId,true,false,resumeSaved);}:null;};
  refreshStatus.textContent = '保留官网有效二维码；过期后重试，扫码与确认期间不自动换码';
  qrRotation = createQrRotation(() => {if(active())void startQrLogin(platform, accountId, true, false, resumeSaved);});
  // Xiaohongshu's saved-session verification runs headlessly. Its official
  // QR/code must stay visible here; other platforms may still use their window.
  if(officialWindowOnly)toast('正在打开 TikTok 官方登录窗口…');
  else if(!prepareBeforeOpen&&(!resumeSaved||platform==='xiaohongshu'))$n('qrModal').classList.add('open');
  else toast(resumeSaved?'正在打开官网验证窗口…':'登录态已复核，正在后台准备官方二维码，就绪后显示');

  const fail = message => {
    if(platform==='xiaohongshu'&&!qrSessionId)health.update({status:'error',sessionProtected:true});
    showImage(null);
    $n('qrPlaceholder').textContent = '请刷新二维码';
    $n('qrStatus').textContent = message;
    health.failed();renderRefresh();refreshStatus.textContent=health.manualAvailable?'自动刷新暂不可用，可手动刷新':'确认或验证期间保留当前会话';
    if((prepareBeforeOpen||resumeSaved||personalPage)&&!$n('qrModal').classList.contains('open'))toast(message);
  };
  try {
    await previousStart?.catch(()=>{});await closing;
    if(!active())return;
    const ready = previousSessionId ? { available: true } : await api('/api/qr-auth/ready');
    if (!active()) return;
    if (!ready.available) { fail('请安装 Microsoft Edge 或 Google Chrome 后重试'); return; }
    const result = await api('/api/qr-auth/start', { method: 'POST', body: JSON.stringify({ platform, accountId, previousSessionId, resumeSaved,replaceSaved,verificationEntry:resumeSaved&&platform==='xiaohongshu',language:getLanguage(),theme:getClientTheme() }) });
    if (!active()) {
      if (result.sessionId !== qrSessionId) await api(`/api/qr-auth/${result.sessionId}`, { method: 'DELETE' }).catch(() => {});
      return;
    }
    qrSessionId = result.sessionId;
    if(replaceSaved)void loadAll({fresh:true}).catch(()=>{});
    if(['xiaohongshu','douyin','channels','tiktok'].includes(platform)||platform==='kuaishou'&&personalPage)remember({platform,accountId,id:result.sessionId,resumeSaved});
    const sessionId = result.sessionId;
    codeForm?.destroy();codeForm=createVerificationCodeForm($n('qrStatus'),payload=>api(`/api/qr-auth/${sessionId}/code`,{method:'POST',body:JSON.stringify({accountId,...payload})}));
    let hasQr = false;
    let choicesKey = '';
    let selecting = false;
    const tick = async () => {
      if (!active()) return;
      try {
        const state = await api(`/api/qr-auth/${sessionId}`,{cache:'no-store'});
        if (!active()) return;
        const directWindow=personalPage&&state.officialWindow===true;
        if(directWindow){$n('qrModal').classList.remove('open');officialVerification?.update(null);}
        codeForm?.update(directWindow?null:state.verificationInput);
        // Personal QR sign-in stays here; challenges continue in the same real browser page.
        if(!personalPage&&!officialVerification)officialVerification=createOfficialVerification($n('qrStatus'),payload=>api(`/api/qr-auth/${sessionId}/verification-action`,{method:'POST',body:JSON.stringify({accountId,...payload})}),{label,directInput:false});
        const verificationView=personalPage?null:state.verificationView;
        officialVerification?.update(verificationView);
        $n('qrModal').classList.toggle('official-verification-active',!!verificationView);
        if(platform==='douyin'&&state.stage==='verification'){$n('qrModalTitle').textContent='抖音本人安全验证';$n('qrTip').textContent='手机扫码已进入官网安全验证，请在下方继续完成。';}
        health.update(state);renderRefresh();
        if(platform==='xiaohongshu'){
          const verification=state.stage==='verification';
          $n('qrModalTitle').textContent=verification?(state.verificationKind==='code'?'输入手机验证码':state.verificationKind==='real-name'?'小红书实名认证':state.verificationKind==='human'?'小红书实人验证':'小红书官方身份验证'):state.authState?.state==='restricted'?'小红书官网访问受限':`扫码登录${label}${accountId==='self'?'（本人账号）':''}`;
          $n('qrTip').textContent=verification?'这是小红书官方要求的认证步骤。请按下方提示完成，当前登录会话会保留。':`使用${label}手机应用扫一扫，确认后自动保存登录状态。`;
        }
        if (state.status === 'success') {
          officialVerification?.update(null);
          qrRotation?.dispose();
          clearChoices();
          $n('qrStatus').textContent = '扫码成功，正在保存登录状态…';
          showImage(null);
          $n('qrPlaceholder').textContent = '正在保存…';
          $n('qrRefreshBtn').disabled = true;
          let committed;
          try {
            committed = await api(`/api/qr-auth/${sessionId}/commit`, { method: 'POST', body: JSON.stringify({ accountId }) });
            if(committed?.ok!==true)throw new Error('尚未确认登录状态已保存，请重试');
          } catch (error) {
            if (!active()) return;
            cleanupQrSession();
            health=qrHealth=createQrRefreshHealth();
            fail(error.message || '登录状态保存失败，请重新扫码');
            $n('qrRefreshBtn').disabled = false;
            return;
          }
          // A late save may update the dashboard, but must never close or edit a newer login.
          if (!active()) { void loadAll({fresh:true}).catch(() => {}); return; }
          // An in-flight bootstrap can still contain the pre-login failure. Do not reopen its prompt.
          const recovery=loginRecovery(S.boot?.accounts||[],S.creds?.[platform],platform);
          if(recovery?.accountId===accountId)sessionStorage.setItem(recovery.key,'shown');
          qrSessionId = null;
          $n('qrStatus').textContent = platform==='kuaishou'?'网页登录已保存；超粉授权以实际采集结果为准':'登录成功，登录状态已保存';
          // Closing depends only on the durable save acknowledgement, never on a dashboard fetch.
          $n('qrModal').classList.remove('open');
          cleanupQrSession();
          if (S.editingId === accountId && S.editingPlatform === platform && committed.account) {
            const uid=$n('f_uid'),cookie=$n('f_cookie');
            if(uid){uid.value=committed.account.uid||'';uid.readOnly=platform==='channels'&&!!committed.account.uid;}
            if(cookie)cookie.value=committed.account.cookie||'';
            S.cookieEcho=committed.account.cookie||'';
          }
          toast(platform==='kuaishou'?'快手网页登录已保存，正在核验超粉数据':platform==='tiktok'?'TikTok 登录已保存':'扫码登录成功');
          void loadAll({fresh:true}).catch(() => {});
          return;
        }
        if (['error', 'expired', 'timeout', 'not_found'].includes(state.status)) {
          officialVerification?.update(null);
          fail(state.note || '登录已结束，请刷新二维码');
          if(health.canRetryAutomatically&&qrRotation?.update(state)){
            $n('qrPlaceholder').textContent = '6 秒后自动更新二维码…';
            refreshStatus.textContent = '正在自动重试，也可手动刷新';
          }
          return;
        }
        const choices = Array.isArray(state.choices) ? state.choices : [];
        if (choices.length) {
          showImage(null);
          document.querySelector('.qr-code-box').hidden = true;
          const container = $n('qrAccountChoices');
          container.hidden = false;
          const key = JSON.stringify(choices);
          if (key !== choicesKey) {
            choicesKey = key;
            container.replaceChildren(...choices.map(choice => {
              const button = document.createElement('button');
              button.type = 'button';
              button.className = 'btn ghost';
              button.textContent = choice.name || '未命名视频号';
              button.addEventListener('click', async () => {
                if (!active() || selecting) return;
                selecting = true;
                container.querySelectorAll('button').forEach(b => { b.disabled = true; });
                try {
                  await api(`/api/qr-auth/${sessionId}/select`, { method: 'POST', body: JSON.stringify({ accountId, choiceId: choice.id }) });
                  if (active()) $n('qrStatus').textContent = '正在核对视频号身份和登录状态…';
                } catch (error) {
                  if (active()) $n('qrStatus').textContent = error.message;
                } finally {
                  selecting = false;
                  if (active()) container.querySelectorAll('button').forEach(b => { b.disabled = false; });
                }
              });
              return button;
            }));
          }
        } else {
          choicesKey = '';
          clearChoices();
          showImage(state.qrImage);
          document.querySelector('.qr-code-box').hidden=!!state.verificationInput||!!verificationView;
          if(prepareBeforeOpen&&state.qrImage&&!$n('qrModal').classList.contains('open')){
            await $n('qrImage').decode().catch(()=>{});
            if(active()&&!document.querySelector('.modal.open,dialog[open]'))$n('qrModal').classList.add('open');
          }
        }
        hasQr ||= !!state.qrImage;
        const rotating = qrRotation?.update(state);
        refreshStatus.textContent = state.stage==='scan-failed'?'本次扫码未完成，请查看下方原因并手动重试':state.sessionProtected?(health.manualAvailable?'二维码暂未更新，可手动重试；不会重开登录':'仅在运营站显示官网二维码，确认与验证期间保留同一会话'):state.qrRefreshPolicy==='official'?'官网二维码有效期间保持不变；已扫码或确认后继续等待同一会话':health.manualAvailable?'自动刷新尚未更新，可手动刷新':rotating ? '过期二维码每 6 秒重试更新' : '确认或验证期间保留当前会话';
        $n('qrPlaceholder').textContent = state.verificationInput?'请在下方输入手机验证码':state.stage==='verification'?(state.verificationPhase==='scanned'?'请在手机上完成身份验证':state.verificationPhase==='confirmed'?'正在等待官网确认验证完成':state.verificationPhase==='expired'?'验证二维码已过期，正在更新':'正在等待官方安全验证二维码')
          :state.stage==='confirmed'?'正在完成网页登录…'
          :state.stage==='verifying'?'正在核验登录身份…'
          :state.stage==='refreshing'?'正在更新二维码…'
          :state.stage==='scan-failed'?'扫码未完成，请手动重试'
          :state.stage==='scanned'||state.note?.includes('已扫码')?'请在手机上确认':'二维码加载中…';
        $n('qrStatus').textContent = state.note || '正在加载官方二维码…';
      } catch {
        if (!active()) return;
        showImage(null);$n('qrPlaceholder').textContent='正在重新确认二维码…';
        qrRotation?.update({status:'pending',stage:'verifying'});
        health.failed();renderRefresh();refreshStatus.textContent=health.manualAvailable?'连接暂不可用，可手动重试':'确认或验证期间保留当前会话';
        $n('qrStatus').textContent = '连接中断，正在重新确认会话状态…';
      }
      // 首张二维码一出现就呈现，出码后降低查询频率。
      if (active()) qrPollTimer = setTimeout(tick, hasQr ? 1000 : 250);
    };
    void tick();
  } catch (error) {
    if (active()) {qrSessionId=previousSessionId;fail(error.message || '二维码启动失败，请稍后重试');if(health.canRetryAutomatically)qrRotation?.update({status:'timeout'});}
  }
}

/** 代次标记同时防止：关闭时启动请求尚未返回、旧轮询覆盖新二维码。 */
export function cleanupQrSession(keepSession = false) {
  generation++;
  codeForm?.destroy();codeForm=null;
  officialVerification?.destroy();officialVerification=null;$n('qrModal')?.classList.remove('official-verification-active');
  qrRotation?.dispose();qrRotation=null;
  clearTimeout(qrPollTimer);
  qrPollTimer = null;
  const id = qrSessionId;
  qrSessionId = null;
  if(!keepSession){remember(null);qrScope=null;}
  const manual=$n('qrRefreshBtn');if(manual){manual.hidden=true;manual.disabled=true;manual.onclick=null;}
  if (id && !keepSession) closing=Promise.allSettled([closing,api(`/api/qr-auth/${id}`, { method: 'DELETE' })]);
  showImage(null);
  clearChoices();
  return closing;
}
