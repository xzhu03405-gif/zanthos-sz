/** Weibo account identity is a decimal UID, never a nickname or post URL. */
export const WEIBO_PUBLIC_SOURCE='weibo-public-profile';
export const WEIBO_SERVER_PROFILE_SOURCE='weibo-server-profile';
const invalid = () => Object.assign(Error('请填写微博数字 UID 或官方账号主页，不要填写昵称或单条微博链接'), {code:'WEIBO_INPUT_INVALID',targetError:true});
export function weiboUidInput(value) {
  if (typeof value !== 'string') throw invalid();
  if (/[\u0000-\u001f\u007f]/.test(value)) throw invalid();
  let uid = value.trim();
  if (/^https:\/\//i.test(uid)) {
    let url;
    try { url = new URL(uid); } catch { throw invalid(); }
    if (url.protocol !== 'https:' || !['weibo.com','www.weibo.com','m.weibo.cn','weibo.cn'].includes(url.hostname) || url.username || url.password || url.port || /^https:\/\/[^/?#]*:/i.test(uid) || url.search || url.hash) throw invalid();
    const match = url.pathname.match(/^\/(?:u\/|profile\/)?([1-9]\d{0,19})\/?$/);
    if (!match || url.pathname.startsWith('/profile/') && url.hostname !== 'm.weibo.cn') throw invalid();
    uid = match[1];
  }
  if (!/^[1-9]\d{0,19}$/.test(uid)) throw invalid();
  return uid;
}
export function weiboProfileUrl(value) { return `https://weibo.com/u/${weiboUidInput(value)}`; }
export function weiboProfileApiUrl(value) { return `https://m.weibo.cn/api/container/getIndex?type=uid&value=${weiboUidInput(value)}`; }
