import {createWalletVisibility} from './wallet-events.mjs';
export function createAvatarPreferences(root,key,schedule){
  const visibility=createWalletVisibility(key);
  function refresh(){
    for(const button of root.querySelectorAll('[data-avatar-side]'))button.setAttribute('aria-pressed',String(button.dataset.avatarSide===visibility.mode));
    const list=root.getElementById('hidden-wallets');list.replaceChildren();
    for(const item of visibility.hidden){
      const button=list.ownerDocument.createElement('button');button.type='button';button.title=item.walletId||item.label;
      const name=list.ownerDocument.createElement('span');name.textContent=item.label+(item.walletId?' · '+item.walletId.slice(-10):'');const restore=list.ownerDocument.createElement('b');restore.textContent='恢复';button.append(name,restore);
      button.setAttribute('aria-label','恢复地址头像 '+item.label);button.onclick=()=>{visibility.restore(item.key);refresh();};list.append(button);
    }
    if(!list.childElementCount)list.textContent='没有隐藏的地址';schedule();
  }
  return {visibility,refresh};
}
