import { api } from './api.js';
import {confirmAction} from './confirmation.js';
import { S, platOf } from './state.js';
import { esc, fmtDelta, $n, toast } from './util.js';
import {loadAll,refreshAllAfterMutation} from './data.js';
import {workspaceGeneration,assertWorkspaceGeneration} from './customer-workspace.js';
import { summarizeGroup } from './group-summary.js';
import { aggregateNumber, paidAggregateDisplay } from './components.js';
import { coverageText } from './metric-quality.js';
import {availabilityAvailable,availabilityNotice} from './availability.js';

const followerChange = s => `24小时 ${fmtDelta(s.dayFollowerDelta) || '—'} · 参与涨跌统计 ${s.dayFollowerCoverage}/${s.active} 个账号`;
const weiboStatus = s => (s.weiboLoginPending?` · ${s.weiboLoginPending} 个微博待登录`:'')
  + (s.weiboPaused?` · ${s.weiboPaused} 个微博未启用监测`:'');

export function groupMetrics(accounts) {
  const s = summarizeGroup(accounts);
  const groupNumber = data => data.total === 0 && !data.unsupported ? (accounts.length ? '已暂停' : '未关联账号') : aggregateNumber(data);
  const paid=paidAggregateDisplay(s.paidUsers,{empty:groupNumber({...s.paidUsers,separated:false}),uiKey:'group:paid-summary'});
  const metric = (title, data, value, detail) => `<div class="stat"><div class="k">${title}${data.separated?'':'（已知合计）'}</div><div class="v">${value}</div><div class="d">${detail}</div></div>`;
  return `<div class="summary ip-summary">${metric('总粉丝',s.followers,groupNumber(s.followers),`${coverageText(s.followers)}<br>${followerChange(s)}`)}${metric('付费用户',{...s.paidUsers,separated:false},paid.value,paid.detail)}
    <div class="stat"><div class="k">健康状态</div><div class="v ip-health" data-semantic="${s.semantic}">${s.label}</div><div class="d">健康 ${s.healthy} · 受限 ${s.restricted} · 待确认 ${s.active - s.healthy - s.restricted - (s.weiboLoginPending||0)}${weiboStatus(s)}</div></div></div>
    <p class="hint">${s.active} 个监测账号 · ${s.paused} 个暂停${s.stale ? ` · ${s.stale} 个数据缺失或超过 30 分钟未更新` : ''}。粉丝数跨平台相加，人数未去重。</p>`;
}

export function groupDirectory(manage = false) {
  const groups = S.boot.groups || [];
  const groupsAvailable=availabilityAvailable(S.boot,'groups');
  return `<section class="section ip-directory ${manage ? 'ip-management' : 'ip-monitor'}"><div class="ip-heading"><div><h3>${manage ? 'IP 群组管理' : '全平台 IP 监测'}</h3><div class="desc">${manage ? '管理 IP 与账号归属。' : '查看各 IP 汇总与跨平台数据。'}</div></div>${manage ? '<button class="btn primary" id="btnNewGroup">+ 新建 IP</button>' : ''}</div>
    ${groupsAvailable?'':availabilityNotice(S.boot,'groups','群组')}
    <div class="ip-grid">${groupsAvailable?groups.map(g => {
      const accounts = S.boot.accounts.filter(a => a.groupId === g.id);
      const s = summarizeGroup(accounts);
      const groupNumber = data => data.total === 0 && !data.unsupported ? (accounts.length ? '已暂停' : '未关联账号') : aggregateNumber(data);
      const platforms = [...new Set(accounts.map(a => platOf(a.platform).label))].join(' / ');
      if (manage) return `<button class="ip-card" data-edit-group="${esc(g.id)}"><strong translate="no">${esc(g.name)}</strong><span class="hint">${esc(platforms || '尚未关联平台账号')} · ${accounts.length} 个账号</span><span class="ip-enter">编辑群组与账号归属 →</span></button>`;
      // Directory cards are buttons. Keep their paid summary non-interactive;
      // the group page supplies the accessible details disclosure.
      const paid=paidAggregateDisplay(s.paidUsers,{empty:groupNumber({...s.paidUsers,separated:false}),disclosure:false});
      const paidContent = `<span>付费用户（已知合计）<br><b>${paid.value}</b><br><small>${paid.detail}</small></span>`;
      return `<button class="ip-card" data-open-group="${esc(g.id)}"><span class="ip-heading"><strong translate="no">${esc(g.name)}</strong><span class="badge" data-semantic="${s.semantic}">${s.label}</span></span><span class="hint">${esc(platforms || '尚未关联平台账号')} · ${accounts.length} 个账号${weiboStatus(s)}</span><span class="ip-mini-metrics"><span>总粉丝（已知合计）<br><b>${groupNumber(s.followers)}</b></span>${paidContent}</span><span class="ip-coverage">${coverageText(s.followers)}<br>${followerChange(s)}</span><span class="ip-enter">进入专属监测 →</span></button>`;
    }).join('') || `<div class="empty">${manage ? '先新建一个 IP 群组，再关联旗下各平台账号' : '暂无 IP 群组，请到「监测账号」页新建并关联旗下账号'}</div>`:'<div class="empty" data-availability-key="groups" data-availability-read="false">群组尚未读取</div>'}</div></section>`;
}

let editingGroup = null;
export function openGroupModal(id = null) {
  editingGroup = id;
  const group = (S.boot.groups || []).find(g => g.id === id);
  $n('groupTitle').textContent = id ? '管理 IP 群组' : '新建 IP 群组';
  $n('g_name').value = group?.name || '';
  const available = S.boot.accounts.filter(a => a.role !== 'benchmark' && (!a.groupId || a.groupId === id));
  $n('groupAccounts').innerHTML = available.map(a => `<label class="ip-choice"><input type="checkbox" value="${esc(a.id)}" ${a.groupId === id ? 'checked' : ''}><span><span translate="no">${esc(a.name || a.uid)}</span><small>${esc(platOf(a.platform).label)} · ${esc(a.uid || '未填 UID')}</small></span></label>`).join('') || '<p class="hint">暂无可关联账号。可先保存群组，再在本页添加账号并选择所属 IP。</p>';
  $n('groupError').textContent = '';
  $n('btnDeleteGroup').hidden = !id;
  $n('groupModal').showModal();
  $n('g_name').focus();
}

export function bindGroupModal() {
  $n('btnCloseGroup').onclick = () => $n('groupModal').close();
  $n('groupForm').onsubmit = async event => {
    event.preventDefault();
    const button = $n('btnSaveGroup');
    button.disabled = true;
    try {
      const payload = { name: $n('g_name').value.trim(), accountIds: [...$n('groupAccounts').querySelectorAll('input:checked')].map(el => el.value) };
      await api(editingGroup ? `/api/groups/${editingGroup}` : '/api/groups', { method: editingGroup ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      $n('groupModal').close();
      await loadAll();
      toast('IP 群组已保存');
    } catch (error) { $n('groupError').textContent = error.message; }
    finally { button.disabled = false; }
  };
  $n('btnDeleteGroup').onclick = async () => {
    const button=$n('btnDeleteGroup');
    if(!editingGroup||button.disabled)return;
    const id=editingGroup,generation=workspaceGeneration();
    button.disabled=true;
    try {
      if(!await confirmAction('确定删除这个 IP 群组？旗下账号和历史数据保留，账号将转为未分组。',{title:'删除 IP 群组',confirmLabel:'删除'}))return;
      assertWorkspaceGeneration(generation);
      await api(`/api/groups/${encodeURIComponent(id)}`,{method:'DELETE'});
      assertWorkspaceGeneration(generation);
      if(S.groupId===id)S.groupId=null;
      $n('groupModal').close();
      await refreshAllAfterMutation({generation,successMessage:'群组已删除，账号已保留'});
    } catch(error) {
      if(error?.code!=='WORKSPACE_CHANGED'){
        $n('groupError').textContent=error.message||'删除群组未完成';
        toast(error.message||'删除群组未完成');
      }
    } finally {button.disabled=false;}
  };
}
