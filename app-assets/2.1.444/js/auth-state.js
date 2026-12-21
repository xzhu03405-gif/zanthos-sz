// Authentication and collection are separate outcomes. A missing metric is not
// evidence that a scan failed, and a pending scan is not a security challenge.
const states = new Set(['verified','verification-required','restricted','login-incomplete','expired','signed-out','permission-denied','checking','unavailable']);
export function collectionAuth(data = {}, {hasCredential = false} = {}) {
  let state;
  if (data.verificationRequired || data.authState?.state === 'verification-required') state = 'verification-required';
  else if (data.authState?.state === 'restricted') state = 'restricted';
  else if (data.permissionDenied || data.youtubeMemberAccess?.state === 'denied') state = 'permission-denied';
  else if (data.sessionExpired || data.authRecovery?.state === 'expired') state = 'expired';
  else if (states.has(data.authState?.state)) state = data.authState.state;
  else if (data.authRecovery?.state === 'retry') state = 'checking';
  else if (data.loginRequired || data.youtubeStudioLoginRequired) state = hasCredential ? 'checking' : 'signed-out';
  else return null;
  return {state, ...(state === 'verification-required' ? {verificationKind: ['real-name','human','code','identity'].includes(data.verificationKind || data.authState?.verificationKind) ? data.verificationKind || data.authState.verificationKind : 'identity'} : {})};
}
export function qrAuthState(value = {}) {
  if (value.status === 'success') return {state:'verified'};
  if (value.authState?.state === 'restricted' || value.stage === 'restricted') return {state:'restricted'};
  if (value.stage === 'verification') return {state:'verification-required', verificationKind:value.verificationKind || 'identity'};
  // QR expiry/confirmation timeout describes this transaction, never an old credential.
  return {state:'login-incomplete'};
}
export function authGuidance(auth,{purpose='basic'}={}) {
  return ({'verification-required':auth?.verificationKind === 'real-name' ? '官网要求实名认证，请退出后重新登录完成' : auth?.verificationKind === 'human' ? '官网要求实人验证，请本人按官方提示完成' : '官网要求安全验证，请退出后重新登录继续',
    restricted:'官网限制了当前访问，请按官网提示处理；尚不能判断登录失效',
    'login-incomplete':'本次扫码登录尚未完成，等待手机确认和官网身份核验',
    expired:'旧登录已被官网确认失效，请重新登录',
    'signed-out':purpose==='creator'?'尚无本人后台授权，请完成本人登录':'尚无有效基础登录，请完成基础登录后读取目标公开资料',
    'permission-denied':'登录账号缺少目标数据权限，请核对账号授权',
    checking:'尚未确认登录失效，请等待登录状态重检',
    unavailable:'数据请求未完成，请检查连接后重试'})[auth?.state] || '';
}
