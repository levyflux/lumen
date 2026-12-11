import {installWidgetStyles} from './widget-styles.mjs';
// Optional UI, loaded only on a user context-menu action. No market services.
export function openPlotMenu({canvas,parent,x,y,price,formatPrice,actions,redraw}){
 if(typeof __DIRECT_ONLY__!=='undefined'&&__DIRECT_ONLY__)installWidgetStyles(canvas.getRootNode());
 const doc=canvas.ownerDocument,menu=doc.createElement('div');menu.className='plot-context-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','图表菜单');
 const items=[['reset','重置视图','Alt+R'],['alert','在此价格设提醒','Alt+A'],['line','在此价格添加水平线','Alt+H'],['copy','复制价格 '+formatPrice(price),''],['settings','外观设置…','']];
 let closed=false;const close=(focus=true)=>{if(closed)return;closed=true;doc.removeEventListener('pointerdown',outside,true);menu.remove();if(focus)canvas.focus({preventScroll:true});redraw();};
 for(const [key,label,shortcut]of items){const b=doc.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.dataset.contextAction=key;b.textContent=label;if(shortcut){const k=doc.createElement('kbd');k.textContent=shortcut;b.append(k);}b.onclick=async()=>{close();try{if(key==='copy'){await doc.defaultView.navigator.clipboard.writeText(formatPrice(price));}else await actions[key]?.(price);}catch{actions.error?.('操作未完成，请重试');}};menu.append(b);}
 function outside(event){if(!event.composedPath().includes(menu))close(false);}
 menu.onkeydown=event=>{const buttons=[...menu.children],index=buttons.indexOf(menu.getRootNode().activeElement);if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length].focus();}};
 parent.append(menu);const box=menu.getBoundingClientRect();menu.style.left=Math.max(0,Math.min(x,canvas.clientWidth-box.width))+'px';menu.style.top=Math.max(0,Math.min(y,canvas.clientHeight-box.height))+'px';doc.addEventListener('pointerdown',outside,true);menu.firstChild.focus({preventScroll:true});redraw();return {destroy:()=>close(false)};
}
