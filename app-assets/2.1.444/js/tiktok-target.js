/** Normalize a TikTok public account handle without accepting unrelated URLs. */
export function tiktokHandleInput(value) {
  let input=String(value||'').trim();
  if(/^https?:\/\//i.test(input)){
    let url;
    try{url=new URL(input);}catch{throw Error('请输入 TikTok 用户名或账号主页链接');}
    const host=url.hostname.toLowerCase().replace(/^www\./,'');
    if(!['tiktok.com','m.tiktok.com'].includes(host))throw Error('请输入 TikTok 用户名或账号主页链接');
    const match=decodeURIComponent(url.pathname).match(/^\/@([^/]+)\/?$/);
    if(!match)throw Error('请填写 TikTok 账号主页链接，不要填写单条视频或短链接');
    input=match[1];
  }
  input=input.replace(/^@/,'').trim();
  if(!/^[A-Za-z0-9._]{2,40}$/.test(input)||input.startsWith('.')||input.endsWith('.')){
    throw Error('TikTok 用户名应为主页 @ 后的字母、数字、点或下划线');
  }
  return input.toLowerCase();
}

export function tiktokProfileUrl(value){return `https://www.tiktok.com/@${encodeURIComponent(tiktokHandleInput(value))}?lang=en`;}
