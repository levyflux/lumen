import {alertModeLabels} from './script-alert-ui.mjs';
// Keep each saved row/condition stable across worker results and live-bar notices.
export function mountSavedScripts({saved,api,open,removed,backtest,refresh,showError}){
 const doc=saved.ownerDocument,entries=new Map(),authored=new WeakMap(),el=(tag,text='')=>Object.assign(doc.createElement(tag),{textContent:text}),write=(n,text)=>{if(authored.get(n)!==text){authored.set(n,text);n.textContent=text;}},button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(showError);return b;};
 return {render(rows,alerts=[]){const keys=new Set(rows.map(r=>r.key));for(const [key,e]of entries)if(!keys.has(key)){e.item.remove();for(const a of e.conditions.values())a.line.remove();entries.delete(key);}
  const order=[];
  for(const row of rows){let e=entries.get(row.key);if(!e){e={item:el('div'),title:el('span'),status:el('span'),conditions:new Map()};e.title.translate=false;e.item.className='script-saved-row';e.item.dataset.scriptKey=row.key;const edit=button('编辑',()=>open(row.key)),copy=button('复制',async()=>{await api.add(e.row.source,{inputs:e.row.inputs});refresh();}),remove=button('删除',async()=>{await api.remove(row.key);removed(row.key);refresh();});const heading=el('span');heading.append(e.title,e.status);e.item.append(heading,edit,copy,remove);e.remove=remove;entries.set(row.key,e);}e.row=row;
   write(e.title,row.name);write(e.status,row.error?' · 错误':row.ready?' · 已计算':' · 等待计算');
   if(row.strategy&&!e.run){e.run=button('运行策略回测',()=>backtest(row.key));e.item.insertBefore(e.run,e.remove);}else if(!row.strategy&&e.run){e.run.remove();e.run=null;}if(e.run&&e.run.disabled!==!row.ready)e.run.disabled=!row.ready;
   order.push(e.item);const conditions=row.conditions||[],seen=new Set(conditions.map(d=>d.condition));for(const [id,a]of e.conditions)if(!seen.has(id)){a.line.remove();e.conditions.delete(id);}
   for(const def of conditions){let a=e.conditions.get(def.condition);if(!a){a={line:el('div'),mode:el('select')};a.line.className='script-alert-setting';a.line.dataset.scriptKey=row.key;a.line.dataset.condition=String(def.condition);a.bell=button('',()=>api.alerts.set(row.key,def.condition,{enabled:!a.setting?.enabled,mode:a.mode.value,requestNotification:true}));for(const [value,label]of Object.entries(alertModeLabels)){const option=el('option',label);option.value=value;a.mode.append(option);}a.mode.onchange=()=>{if(a.setting)return api.alerts.set(row.key,def.condition,{enabled:a.setting.enabled,mode:a.mode.value}).catch(showError);};a.line.append(a.bell,a.mode);e.conditions.set(def.condition,a);}
    a.setting=alerts.find(s=>s.key===row.key&&s.condition===def.condition);write(a.bell,(a.setting?.enabled?'🔔 已启用 · ':'🔔 启用提醒 · ')+def.title);const label='脚本提醒 '+def.title,pressed=String(!!a.setting?.enabled),mode=a.setting?.mode||def.freq;if(a.bell.getAttribute('aria-label')!==label)a.bell.setAttribute('aria-label',label);if(a.bell.getAttribute('aria-pressed')!==pressed)a.bell.setAttribute('aria-pressed',pressed);if(a.mode.getAttribute('aria-label')!=='触发方式 '+def.title)a.mode.setAttribute('aria-label','触发方式 '+def.title);if(a.mode.value!==mode)a.mode.value=mode;order.push(a.line);
   }
  }
  order.forEach((n,i)=>{if(saved.children[i]!==n)saved.insertBefore(n,saved.children[i]||null);});
 }};
}
