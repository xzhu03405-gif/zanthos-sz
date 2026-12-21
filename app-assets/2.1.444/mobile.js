import {t} from './js/ui-preferences.js';
import {isAndroidShell,mountAndroidActions} from './js/android-shell.js';
import {preferenceControls,languageControls} from './js/ui-preferences.js';
const $=id=>document.getElementById(id),message=text=>$('status').textContent=text;
$('connectionLanguage').innerHTML=languageControls();
$('clientPreferences').innerHTML=preferenceControls({includeLanguage:false});
if(isAndroidShell)mountAndroidActions();
$('computerAddress').textContent=location.host;
async function load(){try{const [session,health]=await Promise.all([fetch('/api/session',{cache:'no-store'}),fetch('/api/client/health',{cache:'no-store'})]);if(session.status===401){location.replace('/session?next=%2Fmobile.html');return;}const data=await session.json(),server=await health.json();if(!session.ok||!data?.user)throw Error('登录已过期，请重新登录');if(!health.ok||!server?.ok)throw Error('无法连接到官方服务器');$('mobileIdentity').textContent=data.user.name||'';$('mobileAccount').hidden=data.user.kind!=='user';$('mobileAccount').textContent=t('账号安全');$('enterWorkspace').href=data.user.role==='admin'?'/portal.html':'/portal.html';message('官方服务器连接正常，账号监测数据已同步。');}catch(error){message(error instanceof TypeError?'无法连接到官方服务器':error.message);}}
$('mobileLogout').onclick=async()=>{await fetch('/session/logout',{method:'POST'}).catch(()=>{});location.replace('/session?next=%2Fmobile.html');};
$('reload').onclick=load;$('retryServer').onclick=()=>location.reload();void load();
