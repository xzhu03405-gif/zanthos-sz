const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;if(tag==='strong')n.translate=false;return n;};
const platforms={douyin:'抖音',kuaishou:'快手',xiaohongshu:'小红书',bilibili:'哔哩哔哩',youtube:'YouTube',tiktok:'TikTok',facebook:'Facebook',instagram:'Instagram',zalo:'Zalo OA'};
let expiry=0,timer=null,revokeId=null;
async function api(path,method='GET',body){const r=await fetch(path,{method,cache:'no-store',headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok)throw Error(v.error||'请求失败');return v;}
async function copy(text,button){try{await navigator.clipboard.writeText(text);button.textContent='已复制';}catch{const input=node('input','');input.value=text;button.after(input);input.select();button.textContent='请长按或 Ctrl+C 复制';input.focus();}}
function countdown(){const seconds=Math.max(0,Math.ceil((expiry-Date.now())/1000));$('pairExpiry').textContent=seconds?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' 内有效 · 仅可连接一次':'代码已过期，请重新生成';if(!seconds){$('pairDigits').textContent='已过期';$('copyCode').disabled=true;clearInterval(timer);}}
async function loadDevices(){
 const d=await api('/api/devices');
 if(!$('accounts').children.length)$('accounts').replaceChildren(...d.accounts.map(a=>{const l=node('label','','account-option'),i=document.createElement('input');i.type='checkbox';i.value=a.id;i.checked=true;l.append(i,node('span',a.name+' · '+(platforms[a.platform]||a.platform)));return l;}));
 $('devices').replaceChildren(...d.devices.map(d=>{
  const row=node('article','','device-row'),info=node('div',''),active=!d.revoked&&d.leaseExpiresAt>Date.now();
  info.append(node('strong',d.name),node('p',d.revoked?'已撤销':!active?'连接已到期':(d.workspace?'与电脑同步操作':'已选账号访问')+' · 有效至 '+new Date(d.leaseExpiresAt).toLocaleDateString(),'note'));row.append(info);
  if(active){const grant=node('button',d.workspace?'关闭同步操作':'开启同步操作','secondary');grant.onclick=async()=>{grant.disabled=true;try{await api('/api/devices/'+d.id+'/workspace','PUT',{enabled:!d.workspace});await loadDevices();$('result').textContent=d.workspace?'已关闭此设备的工作台操作权限。':'已允许此设备同步操作，请在手机点「进入工作台」。';}catch(e){$('result').textContent=e.message;grant.disabled=false;}};const b=node('button','撤销连接','secondary');b.onclick=()=>{revokeId=d.id;$('confirmText').textContent='撤销「'+d.name+'」的连接？这台设备需要新的连接代码才能再次进入。';$('deviceConfirm').showModal();};row.append(grant,b);}return row;
 }));if(!d.devices.length)$('devices').append(node('p','还没有连接设备，生成连接代码开始。','note'));
}
async function loadConnection(){const d=await api('/api/devices/connection');$('computer').textContent='当前电脑 · '+d.computerName;
 $('addresses').replaceChildren(...d.addresses.map(a=>{const box=node('div','','address-box'),code=node('code',a.origin),b=node('button','复制地址','secondary');b.onclick=()=>copy(a.origin,b);box.append(node('small',a.label),code,b,node('p','手机浏览器可打开 '+a.url,'note'));return box;}));
 const httpsAddress=d.addresses.find(a=>a.origin.startsWith('https://'));
 $('networkNote').textContent=httpsAddress?'手机浏览器可打开 '+httpsAddress.url:!d.lanEnabled?'当前服务未开启局域网连接。请在电脑启用局域网服务后连接。':!d.addresses.length?'未发现局域网地址，请先将电脑接入 Wi-Fi 或有线网络。':'APK 可直接粘贴上述地址；浏览器在地址后加 /mobile.html。';
}
document.querySelectorAll('[name="permission"]').forEach(i=>i.onchange=()=>{$('accountSelection').hidden=i.value!=='accounts';});
let pairedCode='';
$('pair').onclick=async()=>{const button=$('pair');button.disabled=true;try{const workspace=document.querySelector('[name="permission"]:checked').value==='workspace';const d=await api('/api/devices/pair','POST',{workspace,accountIds:[...$('accounts').querySelectorAll('input:checked')].map(i=>i.value)});pairedCode=d.code;expiry=d.expiresAt;$('pairDigits').textContent=d.code;$('pairResult').hidden=false;$('copyCode').disabled=false;$('copyCode').textContent='复制代码';$('result').textContent=workspace?'本次连接允许同步操作整个工作台。':'本次连接仅允许使用已选账号。';clearInterval(timer);countdown();timer=setInterval(countdown,1000);}catch(e){$('result').textContent=e.message;}finally{button.disabled=false;}};
$('copyCode').onclick=()=>copy(pairedCode,$('copyCode'));
$('reloadDevices').onclick=()=>loadDevices().catch(e=>$('result').textContent=e.message);
$('confirmCancel').onclick=()=>$('deviceConfirm').close();
$('confirmRevoke').onclick=async()=>{try{await api('/api/devices/'+revokeId,'DELETE');$('deviceConfirm').close();await loadDevices();}catch(e){$('confirmText').textContent=e.message;}};
for(const job of [loadDevices(),loadConnection()])job.catch(e=>$('result').textContent=e.message);
