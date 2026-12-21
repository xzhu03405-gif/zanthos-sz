// Server data source summary. No platform login, remote control, or secret storage.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const credentialLabels={available:'服务器已保存凭据（有效性以采集结果为准）',missing:'服务器尚无凭据',unknown:'凭据状态未确认'};
const collectionLabels={ready:'最近采集成功','no-sample':'尚无成功样本','last-attempt-failed':'最近一次采集失败'};
// ★ 2026-12-05 13:58 SZ（用户截图反馈）：境外平台启用数显示 0，界面上看起来像"从来没做过这个平台"，
//   实际是「账号转由越南端代采、本地已停用」。加一行说明，避免误解为功能缺失。
const peerDelegatedPlatforms=new Set(['youtube','tiktok','instagram','facebook','twitter']);
export function mountServerConnectionPanel({host,platform=null,request,intervalMs=60_000}={}){
  if(!host||typeof request!=='function')throw Error('SERVER_CONNECTION_PANEL_OPTIONS_REQUIRED');
  let stopped=false,flight=false;
  async function load(){
    if(stopped||flight)return;flight=true;
    try{
      const status=await request('/api/server-native/status',{cache:'no-store'});
      if(stopped)return;
      if(status?.mode!=='server-native'||status.serverNative!==true||status.sourceOfTruth!=='server'
        ||status?.client?.displayOnly!==true||status?.client?.loginAllowed!==false
        ||status?.client?.collectionAllowed!==false||status?.client?.simulatorAllowed!==false
        ||!Array.isArray(status.platforms))throw Error('SERVER_CONNECTION_STATUS_INVALID');
      const rows=status.platforms.filter(row=>!platform||row.platform===platform);
      if(rows.some(row=>!Object.hasOwn(credentialLabels,row.credentialState)||!Object.hasOwn(collectionLabels,row.collectionState)
        ||!Number.isSafeInteger(row.enabledAccounts)||row.enabledAccounts<0
        ||!(row.lastSuccessAt===null||(Number.isSafeInteger(row.lastSuccessAt)&&row.lastSuccessAt>0))))throw Error('SERVER_CONNECTION_STATUS_INVALID');
      host.innerHTML='<section class="panel"><h2>创作者登录</h2><p>本页仅展示服务器采集结果，不发起平台登录或模拟器操作。</p>'
        +(rows.length?rows.map(row=>'<article><h3>'+esc(row.platform)+'</h3>'
          +(peerDelegatedPlatforms.has(String(row.platform||'').toLowerCase())
              ? '<p>已转越南端代采（本地账号已停用）</p>' : '')
          +'<p>'+esc(collectionLabels[row.collectionState])+'</p><p>'
          +esc(credentialLabels[row.credentialState])+'</p><p>启用账号 '+row.enabledAccounts+' · 最近成功 '
          +(row.lastSuccessAt===null?'尚无':esc(new Date(row.lastSuccessAt).toLocaleString()))+'</p></article>').join(''):'<p>尚无该平台的服务器状态</p>')+'</section>';
    }catch{if(!stopped)host.innerHTML='<section class="panel" role="status"><h2>创作者登录</h2><p>服务器连接状态暂不可用，未将其判定为正常。</p></section>';}
    finally{flight=false;}
  }
  host.textContent='正在读取服务器状态…';void load();
  const timer=setInterval(()=>{if(globalThis.document?.visibilityState!=='hidden')void load();},Math.max(15000,intervalMs));
  return {refresh:load,destroy(){stopped=true;clearInterval(timer);}};
}

