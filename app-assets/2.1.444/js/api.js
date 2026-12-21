/** 后端 API 客户端：有界请求，区分本机恢复与平台业务错误。 */
import { isRuntimeRecovering, recoveryError, reportRuntimeFailure } from './runtime-recovery.js';
import {workstationFetch} from './device-client.js';
import {initializeCustomerWorkspace,isSignedInWorkspace,customerRequestPath,workspaceMarket,workspaceGeneration,assertWorkspaceGeneration,waitCustomerBoundary,expireCustomerWorkspace} from './customer-workspace.js';

export async function api(path, opts = {}) {
  await initializeCustomerWorkspace();
  await waitCustomerBoundary();
  const signedIn=isSignedInWorkspace(),generation=workspaceGeneration();
  path=customerRequestPath(path,(opts.method||'GET').toUpperCase());
  const local = typeof path === 'string' && path.startsWith('/api/');
  const method = (opts.method || 'GET').toUpperCase();
  const healthRead = /^\/api\/(bootstrap|history|credentials|recovery|chart-history)(\?|$)/.test(path)||/^\/api\/customer-workspace\/(bootstrap|accounts|alerts|history\/)/.test(path);
  if (local && isRuntimeRecovering() && (!['GET', 'HEAD'].includes(method) || !healthRead)) throw recoveryError();
  const { timeoutMs = method === 'GET' ? 15000 : 120000, signal, reportRecovery = true, ...request } = opts;
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort(signal.reason);
  if (signal?.aborted) cancel();
  else signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    let res;
    try {
      res = await workstationFetch(path, {
        ...request,
        headers: { 'Content-Type': 'application/json', ...(request.headers || {}), ...(signedIn?{'X-ZANTHOS-Market':workspaceMarket()}:{} ) },
        signal: controller.signal,
      });
    } catch (cause) {
      if (local && (!signal?.aborted || timedOut)) throw recoveryError({ cause });
      throw cause;
    }
    let data;
    try { data = await res.json(); }
    catch (cause) {
      if(res.status===401){if(signedIn)await expireCustomerWorkspace();throw Object.assign(new Error('登录已失效，请重新登录'),{status:401});}
      if (signal?.aborted && !timedOut) throw cause;
      if (local && (timedOut || healthRead || cause instanceof TypeError)) throw recoveryError({ cause });
      if (!res.ok) throw new Error(`请求失败 ${res.status}`);
      throw cause;
    }
    if (!res.ok) {
      if(res.status===401&&signedIn){await expireCustomerWorkspace();throw Object.assign(new Error(data.error||'登录已失效，请重新登录'),{status:401,code:data.code});}
      if(res.status===401&&data.connectionRequired===true){
        const next=`${location.pathname}${location.search}`;
        window.location.assign('/session?next='+encodeURIComponent(next));
        throw Object.assign(new Error(data.error),{status:res.status,code:data.code});
      }
      if (local && ((res.status === 503 && data.recovering === true)
        || (res.status >= 500 && healthRead))) {
        throw recoveryError(data);
      }
      throw Object.assign(new Error(data.error || `请求失败 ${res.status}`),{status:res.status,code:data.code});
    }
    if(signedIn)assertWorkspaceGeneration(generation);
    return data;
  } catch (error) {
    if (error.recovering && reportRecovery) reportRuntimeFailure(error);
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
