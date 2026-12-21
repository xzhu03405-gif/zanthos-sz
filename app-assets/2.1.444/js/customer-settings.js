import {S} from './state.js';
import {getLanguage} from './ui-preferences.js';
import {workspaceMarket,expireCustomerWorkspace,isSignedInWorkspace} from './customer-workspace.js';
import {mountPortalDevice} from './portal-device-workspace.js';
import {accountExportRows,accountCsv,downloadBlob} from './portal-workspace-data.js';
import {workspaceCopy} from './portal-workspace-copy.js';
import {mountPortalCompliance} from './portal-compliance.js';

const label=key=>workspaceCopy(getLanguage(),key);

export function customerSettingsView(){
 return `${isSignedInWorkspace()?'<div class="section" id="customerDeviceWorkspace" data-customer-own-devices data-settings-module="own-devices"></div>':''}
 <div class="section" data-settings-module="own-export"><h3 data-customer-copy="exportData">${label('exportData')}</h3><p class="desc" data-customer-copy="exportNote">${label('exportNote')}</p><button class="btn ghost block" id="btnCustomerExportCsv">CSV</button><button class="btn ghost block" id="btnCustomerExportJson">JSON</button></div>
 ${workspaceMarket()==='vn'?'<div class="section" id="customerCompliance" data-customer-compliance></div>':''}`;
}

export function mountCustomerSettings({api,toast=()=>{}}={}){
 const controller=new AbortController(),signal=controller.signal,deviceRoot=document.getElementById('customerDeviceWorkspace');
 const changeConnection=()=>document.getElementById('btnConnectionSettings')?.click();
 const checkUpdates=async()=>{try{const result=await window.zanthosClient?.checkForUpdates?.(),key={current:'updateCurrent',available:'updateAvailable',installing:'updateInstalling',busy:'updateBusy'}[result?.state]||'updateUnavailable';toast(label(key));}catch{toast(label('updateUnavailable'));}};
 const device=deviceRoot&&isSignedInWorkspace()?mountPortalDevice(deviceRoot,{api,getLanguage,onConnection:changeConnection,onUpdate:checkUpdates,onCurrentRevoked:()=>void expireCustomerWorkspace()}):null;
 device?.render();
 document.getElementById('btnCustomerExportCsv')?.addEventListener('click',()=>downloadBlob(accountCsv(S.boot?.accounts||[]),'text/csv;charset=utf-8','zanthos-accounts.csv'),{signal});
 document.getElementById('btnCustomerExportJson')?.addEventListener('click',()=>downloadBlob(JSON.stringify({exportedAt:Date.now(),market:workspaceMarket(),accounts:accountExportRows(S.boot?.accounts||[])},null,2),'application/json','zanthos-accounts.json'),{signal});
 const complianceRoot=document.getElementById('customerCompliance'),compliance=complianceRoot?mountPortalCompliance(complianceRoot,{api,getLanguage,toast,signal}):null;
 const paint=()=>{for(const element of document.querySelectorAll('[data-customer-copy]'))element.textContent=label(element.dataset.customerCopy);device?.render(false);compliance?.paint();};
 window.addEventListener('zanthos:language-changed',paint,{signal});
 document.getElementById('settingsModal')?.addEventListener('close',()=>controller.abort(),{once:true,signal});
 return {device,compliance,destroy(){controller.abort();device?.clear();compliance?.destroy();}};
}
