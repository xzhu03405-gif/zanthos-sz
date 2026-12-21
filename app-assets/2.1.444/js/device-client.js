const key='zhishen-device-v1';
export const isDeviceWorkspace=typeof location!=='undefined'&&location.pathname==='/workspace.html';
export function savedDevice(){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
export function saveDevice(value){if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key);return value;}
let refreshing;
async function renew(){
 if(!refreshing)refreshing=(async()=>{
  const before=savedDevice();if(!before?.refreshToken)throw Error('请先连接电脑');
  const r=await fetch('/api/client/refresh',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken:before.refreshToken})});
  const data=await r.json();
  if(!r.ok){const latest=savedDevice();if(latest?.refreshToken&&latest.refreshToken!==before.refreshToken)return latest;throw Object.assign(Error(data.error),{code:data.code});}
  // A local disconnect must not be undone by a late refresh response.
  if(savedDevice()?.refreshToken!==before.refreshToken)throw Error('连接已更改，请重新进入');
  return saveDevice(data);
 })().finally(()=>refreshing=null);
 return refreshing;
}
export async function deviceFetch(path,opts={}){
 if(!path.startsWith('/api/client/'))throw Error('设备请求地址无效');
 let auth=savedDevice();if(!auth)throw Object.assign(Error('请先连接电脑'),{code:'invalid_token'});
 if(auth.accessExpiresAt<=Date.now()+10000)auth=await renew();
 const request=token=>fetch(path,{...opts,cache:'no-store',headers:{'Content-Type':'application/json',...opts.headers,Authorization:'Bearer '+token}});
 let r=await request(auth.accessToken);
 if(r.status===401){const data=await r.clone().json().catch(()=>({}));
  const latest=savedDevice();
  if(data.code==='token_expired'||(data.code==='invalid_token'&&latest?.accessToken!==auth.accessToken&&latest?.accessToken)){
   auth=latest?.accessToken!==auth.accessToken?latest:await renew();r=await request(auth.accessToken);
  }
 }
 return r;
}
export async function workstationFetch(path,opts={}){
 if(!isDeviceWorkspace)return fetch(path,opts);
 try{
  const r=await deviceFetch(path.replace(/^\/api\//,'/api/client/workspace/'),opts);
  if(r.status===401||r.status===403){const d=await r.clone().json().catch(()=>({}));if(['invalid_token','invalid_refresh','device_expired','workspace_denied'].includes(d.code))location.replace('/mobile.html?reason='+encodeURIComponent(d.code));}
  return r;
 }catch(e){if(['invalid_token','invalid_refresh','device_expired'].includes(e.code))location.replace('/mobile.html?reason='+encodeURIComponent(e.code));throw e;}
}
