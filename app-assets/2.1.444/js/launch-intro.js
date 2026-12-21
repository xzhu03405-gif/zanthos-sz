/** A bounded introduction: loading the app and its data never waits for playback. */
import {mountLaunchAtmosphere} from './launch-atmosphere.js';
const key='zhishen-intro-v1';
const soundKey='zhishen-intro-sound-v1';
const mobileIntro=location.pathname==='/workspace.html'||/ZhishenAndroid\//.test(navigator.userAgent)||matchMedia('(max-width: 760px)').matches;
// ★ 2026-12-05 14:18 用户令（原话）：「开屏动画太快了现在，要求完整播放」
//   原 2026-12-05 早些时候按「网页 3 秒、手机 1.5 秒」压缩过，实现方式是把
//   video.playbackRate 调到 1.6~2.7 倍强行加速 —— 用户看到的就是"一闪而过"。
//   口径改回：**按视频原生时长完整播放**，不再加速。
//   playbackDurationMs 定义为「兜底上限」（视频读不到 duration 时才用），
//   真正时长由 video.duration 决定；playbackRate 固定 1.0。
//   手机与桌面一致：都要完整播放，不因屏小砍时长。
const playbackDurationMs=15000;  // 仅作兜底上限（视频元数据读不到时），不是目标时长
const NATIVE_PLAYBACK=true;      // 按视频原生速度播放（playbackRate=1）
const handoffDurationMs=mobileIntro?900:240;
// ★★ 2026-12-06 15:47 用户令「客户端开屏后加载过慢」：
//   原来 minimumPlaybackMs=playbackDurationMs(15000)，即使数据早就绪也必须等满 15s，
//   叠加视频本身时长后，客户端从启动到可用明显偏长。
//   改为 minimumPlaybackMs=0：**以视频原生时长为唯一时钟**（保留「完整播放」的要求），
//   视频播完且数据就绪即退，不再额外等一个固定 15s 地板。
//   数据等待仍有 maxWaitMs=15000 兜底，不会因接口慢而无限卡住。
export function startLaunchIntro({ready=null,language='zh',minimumPlaybackMs=0,maxWaitMs=15000}={}) {
  if(document.querySelector('#launchIntro'))return;
  try { if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'seen'); } catch {}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const state={startedAt:performance.now(),playbackStartedAt:null,transitionStartedAt:null,finishedAt:null,reason:null,muted:true};
  window.__zhishenLaunch=state;
  const panel=document.createElement('dialog');panel.id='launchIntro';panel.className='launch-intro'+(mobileIntro?' launch-mobile':'');
  const copy=language==='vi'?{label:'Hoạt ảnh mở đầu ZANTHOS',loading:'Đang chuẩn bị dữ liệu tài khoản…',sound:'Âm thanh mở đầu',off:'Âm thanh: Tắt',on:'Âm thanh: Bật',skip:'Bỏ qua'}:language==='en'?{label:'ZANTHOS introduction',loading:'Preparing account data…',sound:'Introduction audio',off:'Audio: Off',on:'Audio: On',skip:'Skip'}:language==='zh-TW'?{label:'ZANTHOS營運站開場動畫',loading:'正在準備帳號資料…',sound:'開場音效',off:'音效：關',on:'音效：開',skip:'略過'}:{label:'ZANTHOS运营站开屏动画',loading:'正在准备账号数据…',sound:'开屏音效',off:'音效：关',on:'音效：开',skip:'跳过'};
  panel.setAttribute('aria-label',copy.label);
  panel.innerHTML='<div class="launch-stage"><video muted playsinline preload="auto" poster="/media/launch-poster.jpg" aria-label="ZANTHOS Logo 动画"><source src="/media/launch-logo.mp4" type="video/mp4"></video></div><div class="launch-controls"><span role="status">正在准备账号数据…</span><button type="button" class="launch-sound" role="switch" aria-label="开屏音效" aria-checked="false"><span class="launch-sound-label">音效：关</span><span class="launch-sound-track" aria-hidden="true"></span></button><button type="button" class="launch-skip">跳过</button></div>';
  const loadingLabel=panel.querySelector('.launch-controls > [role="status"]');if(loadingLabel)loadingLabel.textContent=copy.loading;
  panel.querySelector('.launch-skip').textContent=copy.skip;
  document.body.append(panel);
  const video=panel.querySelector('video');video.muted=true;video.defaultMuted=true;
  video.addEventListener('loadedmetadata',()=>{
    // ★ 2026-12-05 14:18 用户令「要求完整播放」：
    //   旧：playbackRate = max(1, duration*1000/playbackDurationMs) —— 把视频压进 3s/1.5s
    //   新：固定 1.0（原生速度），动画有多长就播多长，不加速不裁切。
    video.playbackRate=NATIVE_PLAYBACK?1:Math.max(1,video.duration*1000/playbackDurationMs);
  },{once:true});
  const disposeAtmosphere=mountLaunchAtmosphere(panel,video);
  const sound=panel.querySelector('.launch-sound');sound.setAttribute('aria-label',copy.sound);
  let timer,startupTimer,handoffTimer,readyTimer,boundTimer,firstFrame,finished=false,audioRevision=0,readySettled=!ready,readyResult=null;
  const finish=reason=>{
    if(finished)return;finished=true;audioRevision++;clearTimeout(timer);clearTimeout(startupTimer);clearTimeout(handoffTimer);clearTimeout(readyTimer);clearTimeout(boundTimer);
    if(firstFrame!==undefined)video.cancelVideoFrameCallback?.(firstFrame);
    state.finishedAt=performance.now();state.reason=reason;state.muted=video.muted;
    document.removeEventListener('visibilitychange',visibility);
    disposeAtmosphere();
    const toast=panel.querySelector('#toast');if(toast)document.body.append(toast);
    panel.close();panel.remove();document.documentElement.dataset.launchPhase='done';document.dispatchEvent(new Event('zhishen:launch-finished'));
    video.pause();
  };
  const remainingMediaMs=()=>Number.isFinite(video.duration)
    ? Math.max(0,(video.duration-video.currentTime)*1000/video.playbackRate) : playbackDurationMs;
  const beginHandoff=()=>{
    if(finished||state.transitionStartedAt!==null||!readySettled)return;
    state.transitionStartedAt=performance.now();
    state.transitionDurationMs=ready?handoffDurationMs:Math.max(1,Math.min(handoffDurationMs,remainingMediaMs(),playbackDurationMs-(state.transitionStartedAt-state.playbackStartedAt)));
    panel.style.setProperty('--launch-exit-duration',state.transitionDurationMs+'ms');
    panel.classList.add('launch-exiting');
  };
  const completeReadyIntro=()=>{
    if(finished||!readySettled||state.transitionStartedAt!==null)return;
    if(readyResult?.ok===false){finish('data-failed');return;}
    const elapsed=performance.now()-(state.playbackStartedAt??state.startedAt),remaining=Math.max(0,minimumPlaybackMs-elapsed);
    if(remaining>0){clearTimeout(readyTimer);readyTimer=setTimeout(completeReadyIntro,remaining);return;}
    beginHandoff();timer=setTimeout(()=>finish('data-ready'),handoffDurationMs);
  };
  const finishMedia=reason=>{
    if(!ready){finish(reason);return;}
    clearTimeout(startupTimer);state.mediaReason=reason;completeReadyIntro();
  };
  const startPlaybackClock=()=>{
    if(finished||state.playbackStartedAt!==null)return;
    state.playbackStartedAt=performance.now();clearTimeout(startupTimer);
    // Keep the first frame black, then reveal the moving scene with an actual transition.
    if(mobileIntro)requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!finished)panel.classList.add('launch-revealed');}));
    if(ready){completeReadyIntro();return;}
    handoffTimer=setTimeout(beginHandoff,Math.max(0,(Number.isFinite(video.duration)&&video.duration>0?remainingMediaMs():Math.min(playbackDurationMs,remainingMediaMs()))-handoffDurationMs));
    // ★ 2026-12-05 14:18：兜底时长改为「视频原生时长 + 2s」，确保完整播放不被 15s 上限截断。
      const _totalMs=(Number.isFinite(video.duration)&&video.duration>0)?Math.ceil(video.duration*1000)+2000:playbackDurationMs;
      timer=setTimeout(()=>finish('played-full-length'),_totalMs);
  };
  const visibility=()=>{if(document.hidden)finish('background');};
  const renderSound=()=>{
    sound.setAttribute('aria-checked',String(!video.muted));
    sound.querySelector('.launch-sound-label').textContent=video.muted?copy.off:copy.on;
    state.muted=video.muted;
  };
  const play=enabled=>{
    const revision=++audioRevision;
    video.muted=!enabled;renderSound();
    void video.play().catch(()=>{
      if(finished||revision!==audioRevision)return;
      // A browser may require a fresh click even for a saved sound preference.
      if(enabled){video.muted=true;renderSound();void video.play().catch(()=>{
        if(!finished&&revision===audioRevision)finishMedia('playback-unavailable');
      });}else finishMedia('playback-unavailable');
    });
  };
  sound.onclick=()=>{
    if(finished)return;
    const enabled=video.muted;
    try{localStorage.setItem(soundKey,enabled?'on':'off');}catch{}
    play(enabled);
  };
  panel.querySelector('.launch-skip').onclick=()=>finish('skipped');
  panel.addEventListener('cancel',e=>{e.preventDefault();finish('skipped');});
  panel.addEventListener('close',()=>finish('closed'));
  // Count five seconds from the first displayed video frame, excluding loading.
  // Crossfade while frames still move; release an ended video without holding it.
  video.addEventListener('playing',()=>{
    if(finished)return;
    if(typeof video.requestVideoFrameCallback==='function')firstFrame=video.requestVideoFrameCallback(startPlaybackClock);
    else startPlaybackClock();
  },{once:true});
  video.addEventListener('ended',()=>finishMedia('ended'),{once:true});
  video.addEventListener('error',()=>finishMedia('media-error'),{once:true});
  document.addEventListener('visibilitychange',visibility);
  document.documentElement.dataset.launchPhase='playing';panel.showModal();document.dispatchEvent(new Event('zhishen:launch-started'));startupTimer=setTimeout(()=>finishMedia('loading-timeout'),5000);
  if(ready){
    video.loop=true;boundTimer=setTimeout(()=>finish('data-timeout'),Math.max(1000,maxWaitMs));
    Promise.resolve(ready).then(result=>{readySettled=true;readyResult=result;state.dataReadyAt=performance.now();completeReadyIntro();},()=>{readySettled=true;readyResult={ok:false};completeReadyIntro();});
  }
  let enabled=false;try{enabled=localStorage.getItem(soundKey)==='on';}catch{}
  play(enabled);
  return {finish};
}
// The portal supplies its first-data promise; other application entry points
// keep their existing independent, bounded introduction.
// ★★ 2026-12-06 15:46 用户令：开屏只给客户端。
//   服务器端（浏览器访问运营站）不播开屏，直接进应用；客户端保持完整播放。
//   判定与 launch-state.js / index.html 的 native-client 判定同源。
const __isNativeClient=(()=>{try{return !!(window.zanthosClient&&window.zanthosClient.nativeStartup)||/Electron/i.test(navigator.userAgent);}catch(e){return false;}})();
if(location.pathname!=='/portal.html'&&__isNativeClient)startLaunchIntro();
