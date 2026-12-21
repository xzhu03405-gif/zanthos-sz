import {t} from './ui-preferences.js';

const boundSessionLinks=new WeakSet();

function sessionLink(id, pathname, label, disabledReason) {
  const link = document.getElementById(id);
  if (!link) return () => {};
  if (!boundSessionLinks.has(link)) {
    boundSessionLinks.add(link);
    link.addEventListener('click',event=>{if(link.getAttribute('aria-disabled')==='true')event.preventDefault();});
    link.addEventListener('keydown', event => {
      if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (!event.repeat && link.getAttribute('aria-disabled')!=='true') link.click();
    });
  }
  return () => {
    link.ariaLabel = t(label);
    link.title = t(disabledReason || label);
    if (disabledReason) {
      link.removeAttribute('href');
      link.setAttribute('role', 'link');
      link.setAttribute('aria-disabled', 'true');
      link.setAttribute('aria-description', t(disabledReason));
      link.tabIndex = -1;
    } else {
      link.setAttribute('href', pathname);
      link.removeAttribute('aria-disabled');
      link.removeAttribute('aria-description');
      link.removeAttribute('tabindex');
      link.removeAttribute('role');
    }
    link.hidden = false;
  };
}

export function mountSettingsSessionLinks() {
  const {sessionRole,sessionKind}=document.documentElement.dataset;
  const entries=[
    ['btnUsersSettings','/users.html','用户与权限',sessionRole==='admin'?'':'需管理员权限','usersSettingsReason'],
    ['btnAccountSettings','/account.html','账号安全',sessionKind==='user'?'':'使用网页账号登录后可修改密码','accountSettingsReason'],
  ];
  for(const [id,pathname,label,reason,reasonId]of entries){
    sessionLink(id,pathname,label,reason)();
    const note=document.getElementById(reasonId);if(note){note.textContent=t(reason);note.hidden=!reason;}
  }
}

export async function mountSessionUi() {
  try {
    const response = await fetch('/api/session', {cache: 'no-store'});
    if (!response.ok) return;
    const {user} = await response.json();
    if (!user) return;
    document.documentElement.dataset.sessionKind = user.kind || '';
    document.documentElement.dataset.sessionRole = user.role || '';
    const logout = document.getElementById('sessionLogout');
    const paint = () => {
      const badge = document.getElementById('sessionIdentity');
      if (badge) {
        badge.textContent = user.kind === 'desktop' ? t('本机管理员') : `${user.name} · ${t(user.role === 'admin' ? '管理员' : '普通用户')}`;
        badge.hidden = false;
      }
      mountSettingsSessionLinks();
      const button = logout?.querySelector('button');
      if (button) button.title = button.ariaLabel = t('退出网页账号');
    };
    paint();
    window.addEventListener('zanthos:language-changed', paint);
    if (logout && user.kind !== 'desktop') logout.hidden = false;
  } catch {}
}
