import {isMobileClient,getLanguage,getClientTheme} from './ui-preferences.js';
import {api} from './api.js';
import {toast} from './util.js';
const opening=new Map();
/** Every personal verification entry opens its real official browser.
 *  The in-app relay dialog is gone (2.1.136), so there is no window to close any more:
 *  the server session is released by the user closing the real browser window. */
export async function openCreatorVerification(platform,accountId){
 if(isMobileClient)return;
 if(platform==='youtube'&&!accountId){toast('请先添加 YouTube 监测频道，再验证对应频道的创作者授权。');return;}
 const path='/api/creator/'+(platform==='youtube'?'youtube/'+encodeURIComponent(accountId):encodeURIComponent(platform));
 if(opening.has(path))return opening.get(path);
 const task=(async()=>{try{await api(path+'/verify',{method:'POST',body:JSON.stringify({language:getLanguage(),theme:getClientTheme()})});toast('请在已打开的官网验证窗口完成操作，验证通过后自动保存。');}catch(e){toast(e.message);}finally{opening.delete(path);}})();
 opening.set(path,task);return task;
}
