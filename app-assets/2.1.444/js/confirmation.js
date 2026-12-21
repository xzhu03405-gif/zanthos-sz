// Keep confirmations inside the renderer: Windows native confirm() can leave
// Electron's input focus stuck even though the next input is enabled.
let active = false;
export function confirmAction(message, options = {}) {
  const language=document.documentElement.lang;
  const labels=language==='en'?['Confirm action','Confirm','Cancel']:language==='vi'?['Xác nhận thao tác','Xác nhận','Hủy']:language==='zh-TW'?['確認操作','確定','取消']:['确认操作','确定','取消'];
  const {title=labels[0],confirmLabel=labels[1],cancelLabel=labels[2]}=options;
  if (active) return Promise.resolve(false);
  active = true;
  const previous = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.id = 'confirmDialog';
  dialog.className = 'confirm-dialog';
  dialog.setAttribute('aria-labelledby', 'confirmTitle');
  dialog.setAttribute('aria-describedby', 'confirmMessage');
  dialog.innerHTML = '<h3 id="confirmTitle"></h3><p id="confirmMessage"></p><div class="modal-foot"><button type="button" class="btn ghost" data-confirm-cancel autofocus></button><button type="button" class="btn primary" data-confirm-accept></button></div>';
  dialog.querySelector('#confirmTitle').textContent = title;
  dialog.querySelector('#confirmMessage').textContent = message;
  dialog.querySelector('[data-confirm-accept]').textContent = confirmLabel;
  dialog.querySelector('[data-confirm-cancel]').textContent = cancelLabel;
  document.body.append(dialog);
  return new Promise(resolve => {
    let accepted = false, settled = false;
    const settle = value => {if(!settled){settled=true;resolve(value);}};
    // Resolve from the button event itself. Waiting for the dialog's queued
    // close event leaves a short window where a fast reload can happen before
    // the confirmed operation has persisted its result.
    dialog.querySelector('[data-confirm-cancel]').onclick = () => {settle(false);dialog.close();};
    dialog.querySelector('[data-confirm-accept]').onclick = () => {accepted=true;settle(true);dialog.close();};
    dialog.addEventListener('cancel', event => {event.preventDefault();dialog.close();});
    dialog.addEventListener('close', () => {
      const toast = dialog.querySelector('#toast');
      if (toast) document.body.append(toast);
      dialog.remove();active = false;
      if (previous?.isConnected) previous.focus({preventScroll:true});
      settle(accepted);
    }, {once:true});
    dialog.showModal();
  });
}
