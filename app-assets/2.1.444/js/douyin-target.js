/** The user-facing target is a Douyin ID. Legacy profile identifiers remain read-only compatibility inputs. */
export const isDouyinSecUid=value=>typeof value==='string'&&/^MS4wLjAB[A-Za-z0-9_-]{8,160}$/.test(value);
const invalid=()=>Object.assign(Error('请填写主页显示的抖音号，不要填写昵称或主页链接'),{code:'DOUYIN_INPUT_INVALID'});
export function douyinHandleInput(value){
 const id=String(value||'').trim().replace(/^抖音号\s*[:：]\s*/,'').replace(/^@/,'');
 if(!/^MS4wLjAB/.test(id)&&/^[A-Za-z0-9_.-]{1,100}$/.test(id))return id;
 throw invalid();
}
export function legacyDouyinSecUid(value){
 const id=String(value||'').trim();if(isDouyinSecUid(id))return id;
 try{const u=new URL(id);if(u.protocol!=='https:'||!['www.douyin.com','douyin.com'].includes(u.hostname)||u.username||u.password||u.port)return null;
 const sec=/^\/user\/([^/]+)\/?$/.exec(u.pathname)?.[1];return isDouyinSecUid(sec)?sec:null;}catch{return null;}
}
export function matchesStoredTarget(account,stored){
 if(!account||!stored||account.platform!==stored.platform)return false;
 if(account.uid===stored.uid)return true;
 const binding=account.douyinTarget;
 return account.platform==='douyin'&&binding?.handle===account.uid&&account.douyinLegacyUid===stored.uid&&legacyDouyinSecUid(stored.uid)===binding.secUid;
}
