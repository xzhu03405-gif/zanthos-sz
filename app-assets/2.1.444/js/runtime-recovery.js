import {isMobileClient} from './ui-preferences.js';
/** 本机服务恢复协调：只重取读取数据，不重放用户的修改或扫码操作。 */
export const RECOVERY_MESSAGE = isMobileClient?'无法连接到服务器或个人电脑':'正在恢复连接，马上回来';
import {S} from './state.js';
import {intervalSeconds} from './poll-interval.js';

export function createRecoveryLoop({ load, onChange = () => {}, onSessionRequired = () => {}, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now, refreshMs = () => 60000 }) {
  const state = { loading: true, recovering: false, phase: 'loading', attempt: 0, nextRetryAt: null };
  let started = false;
  let running = false;
  let timer = null;
  let stopped = false;
  const publish = () => onChange({ ...state });
  const cancelTimer = () => { if (timer !== null) clearTimer(timer); timer = null; };
  const retryDelay = () => [500, 1000, 2000, 5000][Math.min(state.attempt, 3)];
  const stop = () => { stopped = true; cancelTimer(); };
  const schedule = delay => {
    if (!started || stopped || running) return;
    cancelTimer();
    state.nextRetryAt = state.recovering ? now() + delay : null;
    timer = setTimer(run, delay);
    publish();
  };
  const requireSession = error => {
    if (stopped) return;
    stop();
    state.loading = false;
    state.recovering = false;
    state.phase = 'session-required';
    state.attempt = 0;
    state.nextRetryAt = null;
    publish();
    try { onSessionRequired(error); } catch {}
  };
  const fail = (error = {}) => {
    if (stopped) return;
    if (error?.status === 401) { requireSession(error); return; }
    const newlyRecovering = !state.recovering;
    state.recovering = true;
    state.phase = error?.phase === 'restoring' ? 'restoring' : 'retrying';
    if (newlyRecovering) state.attempt = 0;
    publish();
    if (!running && (newlyRecovering || timer === null)) schedule(retryDelay());
  };
  const ready = () => {
    if (stopped) return;
    state.loading = false;
    state.recovering = false;
    state.phase = 'ready';
    state.attempt = 0;
    state.nextRetryAt = null;
    cancelTimer();
    publish();
    if (!running) schedule(refreshMs());
  };
  async function run() {
    if (running || stopped) return;
    cancelTimer();
    running = true;
    state.nextRetryAt = null;
    if (state.recovering) state.attempt++;
    publish();
    try { await load(); }
    catch (error) { fail(error); }
    finally {
      running = false;
      if (!stopped) schedule(state.recovering ? retryDelay() : refreshMs());
    }
  }
  return {
    start() { if (started || stopped) return; started = true; publish(); void run(); },
    fail,
    ready,
    retryNow() { if (!stopped && state.recovering && !running) schedule(0); },
    stop,
    snapshot: () => ({ ...state }),
  };
}

let loop;
let pendingFailure;
let mounted = false;
let current = { loading: true, recovering: false, phase: 'loading' };

function paintRecovery(state) {
  current = state;
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('runtimeRecovery');
  if (!overlay) return;
  const active = state.loading || state.recovering;
  const introActive = ['pending','playing'].includes(document.documentElement.dataset.launchPhase) || !!document.getElementById('launchIntro')?.open;
  document.body.classList.toggle('runtime-recovering', active);
  document.getElementById('app')?.setAttribute('aria-busy', String(active));
  // 清掉请求发起前或旧调用方的 toast，避免恢复成功后闪出过期的失败提示。
  if (active || overlay.open) document.getElementById('toast')?.classList.remove('show');
  document.getElementById('runtimeRecoveryTitle').textContent = state.recovering ? RECOVERY_MESSAGE : '正在加载账号数据';
  document.getElementById('runtimeRecoveryDetail').textContent = state.recovering
    ? (state.loading ? '正在连接本机服务，账号数据准备好后会自动显示。' : '已保留上次账号数据和编辑内容，恢复后会自动继续。')
    : '账号与 IP 群组准备好后会自动显示。';
  const hasData = Array.isArray(S.boot?.accounts);
  // ★ 2026-12-06 16:03：首帧静态加载层（#bootSplash）的撤除时机。
  //   有账号数据 ⇒ 立刻标记就绪并撤掉；仍在加载 ⇒ 保持显示，作为「跳过动画」后的即时画面。
  if (!active) document.documentElement.dataset.bootReady = '1';
  const banner = document.getElementById('runtimeBanner');
  if (banner) banner.hidden = !(active && hasData && !introActive);
  if (introActive) { if (overlay.open) overlay.close(); return; }
  if (active && hasData && overlay.open) overlay.close();
  if (active && !hasData && !overlay.open) overlay.showModal();
  else if (!active && overlay.open) overlay.close();
}

export function startRuntimeRecovery(load, { onSessionRequired = () => {} } = {}) {
  if (loop || current.phase === 'session-required') return;
  loop = createRecoveryLoop({ load, onChange: paintRecovery, onSessionRequired, refreshMs:()=>Math.min(60000,intervalSeconds(S.boot?.settings)*1000) });
  if (!mounted && typeof document !== 'undefined') {
    mounted = true;
    document.addEventListener('zhishen:launch-started',()=>paintRecovery(current));
    // ★★ 2026-12-06 16:09（用户：「跳过开屏会黑屏 30 秒，之后连弹两个加载页」）：
    //   撤回上一版「launch-finished 时强制 showModal」——它和首帧静态层 #bootSplash
    //   叠加成两个加载画面，且中间还有黑帧。
    //   现在**加载画面只有 #bootSplash 一个**，由数据就绪(data-boot-ready)撤除；
    //   恢复对话框只在真正出错/重连时才出现，启动正常加载阶段不再弹它。
    document.addEventListener('zhishen:launch-finished',()=>{
      const hasData=Array.isArray(S.boot?.accounts);
      if(!current?.loading){document.documentElement.dataset.bootReady='1';}
      paintRecovery(hasData?current:{...(current||{}),loading:false});
    });
    document.getElementById('runtimeRecovery')?.addEventListener('cancel', event => event.preventDefault());
    window.addEventListener('online', () => loop.retryNow());
    window.addEventListener('focus', () => loop.retryNow());
  }
  if (pendingFailure) loop.fail(pendingFailure);
  // ★ 2026-12-06 16:09：启动阶段的加载画面统一交给首帧静态层 #bootSplash，
  //   这里**不再主动弹恢复对话框**（否则与 splash 叠成两个加载页）。
  //   只有真正的失败/重连路径（pendingFailure、loop.fail）才显示对话框。
  if (pendingFailure) {
    // 已在上面 loop.fail，无需额外动作
  }
  loop.start();
}

export function stopRuntimeForSession() {
  pendingFailure = null;
  loop?.stop();
  paintRecovery({ loading: false, recovering: false, phase: 'session-required', attempt: 0, nextRetryAt: null });
}

export function reportRuntimeFailure(error) {
  if (current.phase === 'session-required') return;
  pendingFailure = error;
  if (loop) loop.fail(error);
  else paintRecovery({ ...current, recovering: true, phase: error?.phase || 'retrying' });
}

export function markRuntimeReady() {
  if (current.phase === 'session-required') return;
  pendingFailure = null;
  if (loop) loop.ready();
  else paintRecovery({ loading: false, recovering: false, phase: 'ready' });
}

export const isRuntimeRecovering = () => current.recovering;
export const isRecoveryError = error => error?.recovering === true;

export function recoveryError({ phase = 'retrying', retryAfterMs = 2000, cause } = {}) {
  const error = new Error(RECOVERY_MESSAGE, cause ? { cause } : undefined);
  error.recovering = true;
  error.phase = phase;
  error.retryAfterMs = retryAfterMs;
  return error;
}
