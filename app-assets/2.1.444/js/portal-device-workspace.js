// Customer device controls use this client's bridge; never the operator's
// whole-workstation token, credentials, filesystem or remote-control endpoints.
import {localizedText} from './locales/translate.js';
import {confirmAction} from './confirmation.js';
const labels={
 zh:['设备工作区','当前连接','网页客户端','桌面客户端','手机客户端','更换服务器','检查更新','打开账号安全设置','此设备仅访问当前登录账号的数据。服务器采集、代理和设备管理员设置由运维管理。','此网页没有原生设备桥接；可使用浏览器下载导出文件。'],
 'zh-TW':['裝置工作區','目前連線','網頁用戶端','桌面用戶端','手機用戶端','更換伺服器','檢查更新','開啟帳號安全設定','此裝置僅存取目前登入帳號的資料。伺服器採集、代理和裝置管理員設定由維運管理。','此網頁沒有原生裝置橋接；可使用瀏覽器下載匯出檔案。'],
 en:['Device workspace','Current connection','Web client','Desktop client','Mobile client','Change server','Check for updates','Account security','This device accesses only the signed-in account. Server collection, proxies and device administration are managed by operations.','This web page has no native device bridge. Exported files can be downloaded in the browser.'],
 vi:['Không gian thiết bị','Kết nối hiện tại','Trình duyệt web','Ứng dụng máy tính','Ứng dụng di động','Đổi máy chủ','Kiểm tra cập nhật','Bảo mật tài khoản','Thiết bị chỉ truy cập dữ liệu của tài khoản đang đăng nhập. Việc thu thập, proxy và quản trị thiết bị do bên vận hành quản lý.','Trang web không có cầu nối thiết bị gốc. Có thể tải tệp xuất trong trình duyệt.']
};
const mobileUpdateCopy={zh:'手机版会自动检查更新，无需在这里安装。','zh-TW':'手機版會自動檢查更新，無需在此安裝。',en:'The mobile app checks for updates automatically. Nothing will be installed here.',vi:'Ứng dụng di động tự kiểm tra cập nhật. Không cài đặt tại đây.'};
export function mountPortalDevice(root,{getLanguage,onConnection,onUpdate,api,onCurrentRevoked}){
 let devices=null,error='',loading=false,epoch=0;
 const text=(zh,en,tw,vi)=>({zh,en,'zh-TW':tw,vi}[getLanguage()]||zh);
 async function load(){if(loading)return;const token=epoch;loading=true;error='';try{const result=await api('/api/portal/devices');if(token===epoch)devices=result.devices;}catch(e){if(token===epoch)error=e.message;}finally{if(token===epoch){loading=false;render(false);}}}
 function clear(){epoch++;devices=null;error='';loading=false;root.replaceChildren();}
 const render=(fetch=true)=>{const l=labels[getLanguage()]||labels.zh,mobile=/\bZhishenAndroid\/2\./.test(navigator.userAgent),desktop=!!window.zanthosClient;
 root.replaceChildren();const title=document.createElement('h2');title.textContent=l[0];root.append(title);
 for(const text of [l[1]+': '+location.origin,l[desktop?3:mobile?4:2],l[8],...(!desktop&&!mobile?[l[9]]:[])]){const p=document.createElement('p');p.textContent=text;root.append(p);}
 const actions=document.createElement('div');actions.className='settings-actions';root.append(actions);
 const button=(name,fn)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=name;b.onclick=fn;actions.append(b);};
 if(desktop||mobile)button(l[5],onConnection);
 if(mobile)button(l[6],()=>{let status=root.querySelector('[data-mobile-update-status]');if(!status){status=document.createElement('p');status.dataset.mobileUpdateStatus='';status.className='hint';status.setAttribute('role','status');actions.after(status);}status.textContent=mobileUpdateCopy[getLanguage()]||mobileUpdateCopy.zh;});
 else if(window.zanthosClient?.checkForUpdates)button(l[6],onUpdate);
 const link=document.createElement('a');link.className='secondary';link.href='/account.html';link.textContent=l[7];actions.append(link);
 const devicesWrap=document.createElement('details');devicesWrap.className='devices-fold';
 const heading=document.createElement('summary');heading.style.cursor='pointer';heading.style.listStyle='revert';heading.textContent=text('本账号登录设备','Devices signed in to this account','本帳號登入裝置','Thiết bị đăng nhập tài khoản này');heading.textContent+='（'+((devices||[]).length)+'）'+text('  点击展开','  · click to expand','  · 點擊展開','  · nhấn để mở');devicesWrap.append(heading);root.append(devicesWrap);
 const note=document.createElement('p');note.textContent=text('这里管理本账号的登录连接；服务器浏览器和整站远程管理授权仍由运维管理。','Manage this account’s sign-in connections here. Server browsers and whole-workstation remote access remain operations controls.','此處管理本帳號的登入連線；伺服器瀏覽器及整站遠端管理授權仍由維運管理。','Quản lý kết nối đăng nhập của tài khoản. Trình duyệt máy chủ và quyền điều khiển toàn bộ máy trạm do bên vận hành quản lý.');devicesWrap.append(note);
 for(const d of devices||[]){const card=document.createElement('article');card.className='card';const label=document.createElement('p');label.textContent=d.label;card.append(label);const stamp=document.createElement('p');stamp.className='hint';stamp.textContent=(d.current?text('当前设备 · ','Current device · ','目前裝置 · ','Thiết bị hiện tại · '):'')+String(d.lastActiveAt||'');card.append(stamp);const revoke=document.createElement('button');revoke.className='secondary';revoke.textContent=text('退出此设备','Sign out this device','登出此裝置','Đăng xuất thiết bị');revoke.onclick=async()=>{if(!await confirmAction(revoke.textContent+'?',{title:revoke.textContent,confirmLabel:revoke.textContent}))return;revoke.disabled=true;try{const result=await api('/api/portal/devices/revoke',{method:'POST',body:JSON.stringify({id:d.id})});if(result.current){clear();onCurrentRevoked?.();}else await load();}catch(e){error=e.message;render(false);}};card.append(revoke);devicesWrap.append(card);}
 if(error){const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=error;root.append(p);}
 button(text('刷新设备列表','Refresh device list','重新載入裝置','Làm mới danh sách'),load);
 if(fetch&&devices===null&&!loading)void load();
 };return {render,clear};
}
