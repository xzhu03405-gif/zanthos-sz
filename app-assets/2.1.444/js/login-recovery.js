export const LOGIN_REVIEW_MS=60*24*60*60*1000;
// A deadline or a single 401 cannot trigger login: the backend must finish rechecking the saved session.
export function loginRecovery(accounts,credential,platform='douyin',now=Date.now()) {
 for(const a of accounts){
  if(a.platform!==platform||a.enabled===false||!['auto',undefined].includes(a.source))continue;
  const own=!!a.cookie;
  const stamp=(own?(a.authConfirmedAt||a.createdAt):credential?.updatedAt)||a.authConfirmedAt;
  const confirmed=Date.parse(stamp||'1970-01-01');
  // A web QR cannot repair a missing native Kuaishou super-fan grant; avoid an endless web-login loop.
  const failed=a.latest?.ts>confirmed&&a.latest?.loginRequired&&a.latest?.authRecovery?.state==='expired';
  const missing=!a.hasCookie&&!credential?.hasCookie&&!!a.createdAt;
  if(!failed&&!missing)continue;
  const accountId=own?a.id:'self';
  return {platform,accountId,reason:failed?'expired':'first',key:platform+'-login:'+accountId+':'+String(stamp||'missing')};
 }
 return null;
}
export function recoveryKey(accounts,credential,platform='douyin',now=Date.now()) {
 return loginRecovery(accounts,credential,platform,now)?.key || null;
}
