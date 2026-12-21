/**
 * 弹窗逻辑 —— 账号编辑。
 */

import { api } from './api.js';
import { S, platOf } from './state.js';
import { $n, $$, esc, toast } from './util.js';
import {refreshAllAfterMutation} from './data.js';
import {douyinHandleInput,legacyDouyinSecUid} from './douyin-target.js';
import {xiaohongshuTargetInput} from './xiaohongshu-target.js';
import {bilibiliUidInput} from './bilibili-target.js';
import {tiktokHandleInput} from './tiktok-target.js';
import {weiboUidInput} from './weibo-target.js';
import {availabilityAvailable,availabilityText} from './availability.js';
import {isCustomerWorkspace,workspaceGeneration,assertWorkspaceGeneration} from './customer-workspace.js';
let savingAccount=false,modalGeneration=0;
const platformDrafts=new Map();
const platformFields=['uid','roomId','apiUrl','source','status','statusUntil','statusNote'];
function selectPlatform(platform) {
  if(platform===S.editingPlatform)return;
  platformDrafts.set(S.editingPlatform,{
    ...Object.fromEntries(platformFields.map(key=>[key,$n('f_'+key).value])),
    collectMembers:$n('f_collectMembers').checked,
  });
  S.editingPlatform=platform;
  syncForm();
  const draft=platformDrafts.get(platform)||{source:'auto',collectMembers:true};
  for(const key of platformFields){
    const field=$n('f_'+key);
    if(key==='source'&&draft.source==='')field.insertAdjacentHTML('afterbegin','<option value="" disabled>请选择采集来源</option>');
    field.value=draft[key]||'';
  }
  $n('f_collectMembers').checked=draft.collectMembers;
  const saved=S.boot?.accounts?.find(a=>a.id===S.editingId);
  $n('f_uid').readOnly=false;
  $n('platformChangeNotice').classList.toggle('hidden',!saved||saved.platform===platform);
  for(const button of $$('#platformChips .chip')){
    const selected=button.dataset.plat===platform;
    button.classList.toggle('on',selected);button.setAttribute('aria-pressed',String(selected));
  }
  syncSourceFields();
}

/* ---------------------------- 账号编辑弹窗 ---------------------------- */

export function renderPlatformChips() {
  const cur = S.editingPlatform;
  $n('platformChips').innerHTML = (S.boot?.platforms || [])
    .map((p) => `<button type="button" class="chip ${p.key === cur ? 'on' : ''}" data-plat="${p.key}" aria-pressed="${p.key === cur}">${esc(p.label)}</button>`)
    .join('');
  $$('#platformChips .chip').forEach((b) =>
    b.addEventListener('click', () => {
      selectPlatform(b.dataset.plat);
    }),
  );
}

export function syncForm() {
  const p = platOf(S.editingPlatform);
  $n('youtubeAccessNotice').classList.toggle('hidden',S.editingPlatform!=='youtube');
  $n('uidLabel').textContent = p.idLabel || 'UID';
  $n('uidHint').textContent = p.idHint || '';
  $n('f_uid').placeholder=S.editingPlatform==='douyin'?'例如 dufuzhixin':S.editingPlatform==='weibo'?'例如 2803301701':'';
  $n('sourceHint').textContent = [p.docs, S.editingPlatform==='weibo'?'当前微博采集通道未提供付费人数。':''].filter(Boolean).join(' ');
  $n('f_source').innerHTML = (p.sources || [{ value: 'auto', label: '自动' }])
    .filter(s => s.value !== 'manual')
    .map((s) => `<option value="${s.value}">${esc(s.label)}</option>`)
    .join('');
  $n('f_status').innerHTML = (S.boot.manualStatusOptions || [])
    .map((s) => `<option value="${s.value}">${esc(s.label)}</option>`)
    .join('');
  $n('f_roomId').placeholder = S.editingPlatform === 'bilibili' ? '留空自动获取（用于舰长数）' : '一般不需要';
  const hideRoom = ['xiaohongshu', 'youtube', 'tiktok','facebook','instagram','zalo','weibo'].includes(S.editingPlatform);
  for (const id of ['roomLabel', 'f_roomId']) $n(id).classList.toggle('hidden', hideRoom);
  $n('f_name').placeholder = '展示用的昵称';
  // 会员采集开关仅抖音显示
  $n('memberWrap').style.display = S.editingPlatform === 'douyin' ? '' : 'none';
  syncSourceFields();
}

export function syncSourceFields() {
  const src = $n('f_source').value;
  const account=S.boot?.accounts?.find(row=>row.id===S.editingId);
  const fallbackWrap=$n('weiboPublicFallbackWrap');
  if(fallbackWrap)fallbackWrap.classList.toggle('hidden',account?.platform!=='weibo'||S.editingPlatform!=='weibo'||src!=='auto'||isCustomerWorkspace());
  $n('apiWrap').classList.toggle('hidden', src !== 'api');
}

export function syncAccountRoleFields() {
  const role = $n('f_role')?.value === 'benchmark' ? 'benchmark' : 'own';
  const select = $n('f_groupId');
  if (!select) return;
  if (role === 'benchmark') {
    if (select.value && select.value !== S.boot?.benchmarkGroup?.id) select.dataset.ownGroup = select.value;
    const group = S.boot?.benchmarkGroup || {id:'__benchmark_group__',name:'对标群组'};
    select.innerHTML = `<option value="${esc(group.id)}">${esc(group.name)}</option>`;
    select.value = group.id;
    select.disabled = true;
    $n('roleHint').textContent = '对标账号自动归入对标群组，只读取平台公开数据，不计入运营 IP 总览与告警。';
    return;
  }
  if(!availabilityAvailable(S.boot,'groups')){
    select.innerHTML='<option value="">群组尚未读取</option>';
    select.value='';
    select.disabled=true;
    $n('roleHint').textContent=availabilityText(S.boot,'groups','群组');
    return;
  }
  const selected = select.dataset.ownGroup || '';
  select.innerHTML = '<option value="">未分组</option>' + (S.boot.groups || []).map(g => `<option translate="no" value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
  select.value = (S.boot.groups || []).some(g => g.id === selected) ? selected : '';
  select.disabled = false;
  $n('roleHint').textContent = '运营中账号可加入真实 IP 群组，参与总览、告警和运营分析。';
}

export function openAccountModal(id) {
  modalGeneration++;
  platformDrafts.clear();
  $n('platformChangeNotice').classList.add('hidden');
  S.editingId = id;
  const a = id ? S.boot.accounts.find((x) => x.id === id) : null;
  S.editingPlatform = a?.platform || 'bilibili';
  $n('accountModalTitle').textContent = a ? '编辑账号' : '添加账号';
  renderPlatformChips();
  syncForm();

  const name = $n('f_name');
  name.value = a?.name || '';
  name.disabled = false;
  name.readOnly = false;
  $n('f_role').value = a?.role === 'benchmark' ? 'benchmark' : 'own';
  $n('f_groupId').dataset.ownGroup = a?.role === 'benchmark' ? '' : (a?.groupId || '');
  syncAccountRoleFields();
  $n('f_tags').value = (a?.tags || []).join(', ');
  $n('f_uid').value = a?.platform==='douyin'&&legacyDouyinSecUid(a.uid)?'':a?.uid || '';
  if(a?.platform==='douyin'&&legacyDouyinSecUid(a.uid))$n('uidHint').textContent='旧账号正在核对抖音号；留空可保留原监测和历史。';
  $n('f_uid').readOnly = false;
  $n('f_roomId').value = a?.roomId || '';
  $n('f_apiUrl').value = a?.apiUrl || '';
  $n('f_enabled').checked = a ? a.enabled !== false : true;
  $n('f_collectMembers').checked = a ? a.collectMembers !== false : true;
  const fallback=$n('f_weiboPublicFallback');
  if(fallback)fallback.checked=a?.weiboPublicFallback===true;
  if (a?.source === 'manual') {
    // Preserve legacy account settings when only its display name is edited.
    $n('f_source').insertAdjacentHTML('afterbegin', '<option value="" disabled>请选择采集来源</option>');
    $n('f_source').value = '';
  } else if (a) $n('f_source').value = a.source || 'auto';
  $n('f_status').value = a?.status?.manual || '';
  $n('f_statusUntil').value = a?.status?.until || '';
  $n('f_statusNote').value = a?.status?.note || '';
  syncSourceFields();
  $n('accountModal').classList.add('open');
  $n('accountModal').querySelector('.modal-body').scrollTop = 0;
  name.focus({ preventScroll: true });
  name.setSelectionRange(name.value.length, name.value.length);
}

export async function saveAccount() {
  if(savingAccount)return;
  const generation=modalGeneration,workspace=workspaceGeneration(),editingId=S.editingId;
  const payload = {
    platform: S.editingPlatform,
    name: $n('f_name').value.trim(),
    groupId: $n('f_groupId').value,
    role: $n('f_role').value === 'benchmark' ? 'benchmark' : 'own',
    tags: $n('f_tags').value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean),
    uid: $n('f_uid').value.trim(),
    roomId: $n('f_roomId').value.trim(),
    ...($n('f_source').value ? { source: $n('f_source').value } : {}),
    apiUrl: $n('f_apiUrl').value.trim(),
    enabled: $n('f_enabled').checked,
    collectMembers: $n('f_collectMembers').checked,
    status: {
      manual: $n('f_status').value,
      until: $n('f_statusUntil').value,
      note: $n('f_statusNote').value.trim(),
    },
  };
  if (!payload.uid && !payload.name) return toast('请填写 UID 或名称');
  savingAccount=true;
  const button=$n('btnSaveAccount'),buttonLabel=button.textContent;button.disabled=true;button.setAttribute('aria-busy','true');
  try {
    const original=S.boot?.accounts?.find(a=>a.id===editingId);
    if(payload.platform==='bilibili'&&payload.source==='auto'&&(!original||original.platform!==payload.platform||original.uid!==payload.uid))payload.uid=bilibiliUidInput(payload.uid);
    if(payload.platform==='douyin'){
      const existing=S.boot?.accounts?.find(a=>a.id===editingId);
      if(!payload.uid&&existing?.platform==='douyin'&&legacyDouyinSecUid(existing.uid))delete payload.uid;
      else payload.uid=douyinHandleInput(payload.uid);
    }
    if(payload.platform==='xiaohongshu'){
      const target=xiaohongshuTargetInput(payload.uid);payload.uid=target.kind==='red-id'?target.redId:target.uid;
    }
    if(payload.platform==='tiktok')payload.uid=tiktokHandleInput(payload.uid);
    if(payload.platform==='weibo'){
      payload.uid=weiboUidInput($n('f_uid').value);
      // 和服务端写入规则一致。见 docs/adr/paid-collectors.md。
      payload.collectMembers=false;
      delete payload.roomId;
      delete payload.apiUrl;
      const fallback=$n('f_weiboPublicFallback');
      if(original?.platform==='weibo'&&payload.source==='auto'&&fallback&&!isCustomerWorkspace()
        &&fallback.checked!==(original.weiboPublicFallback===true))payload.weiboPublicFallback=fallback.checked;
    }
    const base=isCustomerWorkspace()?'/api/portal/accounts':'/api/accounts';
    assertWorkspaceGeneration(workspace);
    await api(editingId?base+'/'+encodeURIComponent(editingId):base,{
      method:editingId?'PUT':'POST',body:JSON.stringify(payload),
    });
    assertWorkspaceGeneration(workspace);
    if(generation===modalGeneration)$n('accountModal').classList.remove('open');
    await refreshAllAfterMutation({generation:workspace,successMessage:editingId?'账号已保存':'账号已创建'});
  } catch(e) {
    if(e?.code!=='WORKSPACE_CHANGED')toast(e.message||'账号保存未完成');
  } finally {
    savingAccount=false;button.disabled=false;button.textContent=buttonLabel;button.setAttribute('aria-busy','false');
  }
}
