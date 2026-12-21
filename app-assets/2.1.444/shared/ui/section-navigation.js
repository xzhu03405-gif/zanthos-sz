/** One navigation owner per page; section content is never copied between views. */
export function createSectionNavigation({root,onChange=()=>{},defaultSection='nodes'}){
  const document=root.ownerDocument,window=document.defaultView;
  const buttons=[...root.querySelectorAll('[data-section-target]')];
  const panels=[...document.querySelectorAll('section[data-section]')];
  const names=new Set(buttons.map(button=>button.dataset.sectionTarget));
  // 2026-12-06 16:28：用户要求的深链别名；内部 section 仍叫 schedule/updates。
  const aliases={collect:'schedule',release:'updates'};
  const hashFor={schedule:'collect',updates:'release'};
  const resolve=name=>aliases[name]||name;
  const publicHash=name=>hashFor[name]||name;
  const fallback=names.has(defaultSection)?defaultSection:buttons[0]?.dataset.sectionTarget;
  if(!fallback)throw Error('Section navigation requires at least one destination');
  let current=null;
  function show(name){
    name=resolve(name);
    if(!names.has(name))name=fallback;
    for(const button of buttons){
      const selected=button.dataset.sectionTarget===name;
      button.classList.toggle('active',selected);
      button.setAttribute('role','tab');
      button.setAttribute('aria-selected',String(selected));
      button.tabIndex=selected?0:-1;
    }
    for(const panel of panels)panel.hidden=panel.dataset.section!==name;
    if(current!==name){current=name;onChange(name);}
  }
  function fromHash(){
    const raw=window.location.hash.slice(1);
    const name=resolve(raw);
    if(names.has(name)){
      show(name);
      if(raw!==publicHash(name))window.history.replaceState(null,'',window.location.pathname+window.location.search+'#'+publicHash(name));
    }else{window.history.replaceState(null,'',window.location.pathname+window.location.search+'#'+publicHash(fallback));show(fallback);}
  }
  function activate(name,{replace=false}={}){
    name=resolve(name);
    if(!names.has(name))return false;
    const hash=publicHash(name);
    if(window.location.hash!=='#'+hash){
      if(replace)window.history.replaceState(null,'',window.location.pathname+window.location.search+'#'+hash);
      else window.location.hash=hash;
    }
    show(name);
    return true;
  }
  function click(event){
    const button=event.target.closest('[data-section-target]');
    if(button&&root.contains(button)){event.preventDefault();activate(button.dataset.sectionTarget);}
  }
  function keydown(event){
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const index=buttons.indexOf(event.target.closest('[data-section-target]'));
    if(index<0)return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
    buttons[next].focus();activate(buttons[next].dataset.sectionTarget);
  }
  root.addEventListener('click',click);root.addEventListener('keydown',keydown);
  window.addEventListener('hashchange',fromHash);fromHash();
  return {activate,get current(){return current;},dispose(){root.removeEventListener('click',click);root.removeEventListener('keydown',keydown);window.removeEventListener('hashchange',fromHash);}};
}
