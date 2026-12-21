const parseUrl=value=>{try{return new URL(String(value||'').trim());}catch{return null;}};
const host=value=>String(value||'').toLowerCase().replace(/^www\./,'');

export function facebookTargetInput(value){
 let input=String(value||'').trim(),url=parseUrl(input);
 if(url){if(!['facebook.com','m.facebook.com'].includes(host(url.hostname)))throw Error('请输入 Facebook 专页或公开主页链接');input=decodeURIComponent(url.pathname).split('/').filter(Boolean)[0]||'';}
 input=input.replace(/^@/,'').trim();
 if(!/^[A-Za-z0-9.]{3,80}$/.test(input)||['login','pages','watch','reel','groups'].includes(input.toLowerCase()))throw Error('请输入 Facebook 专页用户名、主页编号或主页链接');
 return input;
}
export const facebookProfileUrl=value=>`https://www.facebook.com/${encodeURIComponent(facebookTargetInput(value))}`;

export function instagramTargetInput(value){
 let input=String(value||'').trim(),url=parseUrl(input);
 if(url){if(!['instagram.com','m.instagram.com'].includes(host(url.hostname)))throw Error('请输入 Instagram 公开主页链接');input=decodeURIComponent(url.pathname).split('/').filter(Boolean)[0]||'';}
 input=input.replace(/^@/,'').trim();
 if(!/^[A-Za-z0-9._]{1,30}$/.test(input)||input.startsWith('.')||input.endsWith('.'))throw Error('Instagram 用户名应为主页 @ 后的字母、数字、点或下划线');
 return input.toLowerCase();
}
export const instagramProfileUrl=value=>`https://www.instagram.com/${encodeURIComponent(instagramTargetInput(value))}/`;

export function zaloTargetInput(value){
 let input=String(value||'').trim(),url=parseUrl(input);
 if(url){if(host(url.hostname)!=='zalo.me')throw Error('请输入 Zalo OA 链接或 OA 编号');input=decodeURIComponent(url.pathname).split('/').filter(Boolean)[0]||'';}
 input=input.replace(/^@/,'').trim();
 if(!/^[A-Za-z0-9._-]{3,100}$/.test(input))throw Error('请输入 Zalo Official Account 的公开链接、短名称或 OA 编号');
 return input;
}
export const zaloProfileUrl=value=>`https://zalo.me/${encodeURIComponent(zaloTargetInput(value))}`;

export function toutiaoTargetInput(value){
 let input=String(value||'').trim(),url=parseUrl(input);
 if(url){
  if(!['toutiao.com','m.toutiao.com'].includes(host(url.hostname)))throw Error('请输入今日头条头条号主页链接或用户 ID');
  const parts=decodeURIComponent(url.pathname).split('/').filter(Boolean);
  const userIndex=parts.findIndex(part=>part==='user');
  // 2026-12-09 13:57 SZ：头条分享链接常见 /c/user/token/MS4wLjABAAAA…/ 形式，
  // 原实现把 "token" 当成 uid ⇒ 报"应为 5-25 位数字"。这里识别 token 段。
  if(userIndex>=0&&parts[userIndex+1]==='token')input=parts[userIndex+2]||'';
  else input=userIndex>=0?parts[userIndex+1]||'':(url.searchParams.get('uid')||'').trim();
 }
 input=input.replace(/^@/,'').trim();
 if(!/^\d{5,25}$/.test(input)&&!/^MS4wLjABAAAA[\w-]{6,}$/.test(input))throw Error('今日头条用户 ID 应为 5-25 位数字，或 /c/user/<id>/、/c/user/token/<token>/ 主页链接');
 return input;
}
export const toutiaoProfileUrl=value=>{const t=toutiaoTargetInput(value);return /^\d{5,25}$/.test(t)?`https://www.toutiao.com/c/user/${t}/`:`https://www.toutiao.com/c/user/token/${encodeURIComponent(t)}/`;};
