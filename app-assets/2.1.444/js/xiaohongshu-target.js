const PROFILE_ID=/^[a-f\d]{24}$/i;
const INPUT_HINT='请填写主页显示的小红书号（数字、字母、下划线或短横线）；也可粘贴原有账号主页链接';
const invalid=message=>Object.assign(Error(message||INPUT_HINT),{targetError:true});

export function profileInput(value){
 const input=String(value||'').trim();
 if(PROFILE_ID.test(input)){const uid=input.toLowerCase();return {uid,url:`https://www.xiaohongshu.com/user/profile/${uid}`};}
 const links=input.match(/https?:\/\/[^\s<>"'，。、“”‘’（）()【】]+/gi)||[];
 if(links.length!==1)throw invalid('请输入小红书账号主页链接（/user/profile/ 后的 24 位 ID）或主页分享文本；昵称和小红书号不能代替主页 ID');
 const link=links[0].replace(/[.,;!?，。；！？、]+$/,'');let u;
 try{u=new URL(link);}catch{throw invalid();}
 if(['xhslink.com','www.xhslink.com'].includes(u.hostname))throw invalid('请先在浏览器打开分享短链，复制展开后的账号主页链接，或直接填写小红书号');
 if(link.includes('\\')||u.protocol!=='https:'||!['xiaohongshu.com','www.xiaohongshu.com'].includes(u.hostname)||u.username||u.password||u.port)throw invalid();
 const match=/^\/user\/profile\/([a-f\d]{24})\/?$/i.exec(u.pathname);if(!match)throw invalid();
 const uid=match[1].toLowerCase();return {uid,url:`https://www.xiaohongshu.com/user/profile/${uid}`};
}

export function xiaohongshuTargetInput(value){
 const input=String(value||'').trim().replace(/^小红书号\s*[:：]\s*/,'');
 if(PROFILE_ID.test(input)||/https?:\/\//i.test(input))return {kind:'profile',...profileInput(input)};
 if(!/^[a-z\d_-]{1,64}$/i.test(input))throw invalid();
 return {kind:'red-id',redId:input};
}

export function matchedXiaohongshuTarget(account){
 const input=xiaohongshuTargetInput(account.uid),bound=account.xiaohongshuTarget;
 if(input.kind==='profile')return input;
 return bound?.redId===input.redId&&PROFILE_ID.test(bound.profileUid||'')
  ?{...input,uid:bound.profileUid.toLowerCase(),url:`https://www.xiaohongshu.com/user/profile/${bound.profileUid.toLowerCase()}`} : input;
}
