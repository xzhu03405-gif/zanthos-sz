import {isDeviceWorkspace,savedDevice,workstationFetch} from './device-client.js';
import {mountAndroidActions} from './android-shell.js';
export function mountDeviceWorkspace(){
 if(!isDeviceWorkspace)return;
 if(!savedDevice()){location.replace('/mobile.html');return;}
 document.body.classList.add('device-workspace');
 mountAndroidActions(document.querySelector('.topbar-actions'));
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href="/devices.html"]');if(!a)return;e.preventDefault();document.getElementById('btnSettings')?.click();
 });
}
export async function exportWorkstation(hours){
 if(!isDeviceWorkspace){location.href='/api/export.csv?hours='+hours;return;}
 const r=await workstationFetch('/api/export.csv?hours='+hours);if(!r.ok)throw Error('导出失败，请检查电脑连接');
 const u=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=u;a.download='运营站-'+hours+'小时.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);
}
