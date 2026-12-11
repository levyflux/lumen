import {compactChecksCSS} from './compact-checks.mjs';
export function mountLayoutUI({root,toolbar,api,container}){
 const doc=root.ownerDocument,el=(tag,text)=>Object.assign(doc.createElement(tag),{textContent:text||''});
 const css=el('style');
 css.textContent=compactChecksCSS+'.lumen-layout :focus-visible{outline:2px solid var(--accent,#5b9cff);outline-offset:2px}.lumen-layout [data-layout-compact]{display:none}@media(max-width:768px){.lumen-layout>nav{height:52px;box-sizing:border-box;flex-wrap:nowrap!important}.lumen-layout>nav>button:not([data-layout-compact]),.lumen-layout>nav>output{display:none!important}.lumen-layout [data-layout-compact]{display:block!important}.lumen-layout [data-pane-switch]{max-width:45%;min-width:0}}';
 root.append(css);
 let dialogs,request=0,closed=false;
 async function open(kind){
  if(closed)return;
  const token=++request;
  try{
   if(!dialogs){
    const {mountLayoutDialogs}=await import('./layout-dialogs.mjs');
    if(closed||token!==request)return;
    dialogs=mountLayoutDialogs({root,toolbar,api,container,el});
   }
   dialogs[kind]();
  }catch(error){if(!closed&&token===request)toolbar.querySelector('output').textContent=error.message;}
 }
 const picker=()=>open('picker'),transfer=()=>open('transfer');
 const buttons=[];for(const[label,fn]of [['布局…',picker],['布局导入/导出',transfer],['自选导入/导出',()=>api.charts[0]?.watchlist.open()]]){const b=el('button',label);b.type='button';b.onclick=fn;toolbar.append(b);buttons.push(b);}
 const compact=el('button','布局…');compact.type='button';compact.dataset.layoutCompact='';compact.setAttribute('aria-label','布局…');compact.onclick=picker;toolbar.append(compact);buttons.push(compact);
 return {picker,transfer,update(count){compact.textContent='布局 · '+count+' 图';},destroy(){closed=true;dialogs?.destroy();css.remove();compact.remove();buttons.forEach(b=>b.remove());}};
}
