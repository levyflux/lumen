import {onWorkspaceIdle} from './idle-task.mjs';
import {numericFont} from './numeric-font.mjs';
import {createAlertBook,ALERT_CONDITIONS,createAlertProtection} from './price-alerts.mjs';
import {rectsOverlap} from './protected-rects.mjs';
const permissionRequests=new WeakSet();
export function mountAlertControls({root,body,scope,registry,redraw,formatPrice,currentPrice,storage,context,deferList=false,book:providedBook},appendRows){
 const $=id=>root.getElementById(id),doc=body.ownerDocument,win=doc.defaultView;
 const book=providedBook||createAlertBook(scope,{storage}),protection=createAlertProtection(registry);let toastTimer,external,advanced,pending,disposed=false;
 const ensure=()=>{if(book.current===null)book.baseline(currentPrice());return pending??=(import('./alert-advanced.mjs').then(m=>{if(!disposed)advanced=m.mountAdvancedAlerts({root,body,scope,storage,book,context,render:renderList,redraw,toast,notify:(text,id)=>notify(text,id,true),permission:requestPermission,scriptRows:()=>external?.list?.()||[],scriptImport:(row,check)=>external?.import?.(row,check),rearmExternal:id=>external?.rearm?.(id)});return advanced;}).catch(()=>{pending=null;toast('提醒组件载入失败，请重试');}));};
 const node=(tag,text)=>Object.assign(doc.createElement(tag),{textContent:text});
 function toast(text){const output=$('alert-toast');output.textContent=text;output.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{output.hidden=true;redraw();},8000);redraw();}
 let cancelList,listLoad;
 function renderList(){
  cancelList?.();cancelList=undefined;
  const rows=book.list(),total=rows.length+(external?.count?.()||0);$('alert-count').textContent=total?' ('+total+')':'';const listNode=$('alert-list');listNode.replaceChildren();
  if(!rows.length&&!external)listNode.append(node('p','暂无提醒 · Alt+A 设置十字线价格'));
  if(rows.length){
   if(!appendRows){
    listLoad??=import('./alert-list-view.mjs').then(module=>{
     appendRows=module.appendAlertRows;if(!disposed)renderList();
    }).catch(error=>{listLoad=null;if(!disposed)toast(error.message);});
    return;
   }
   appendRows(rows,listNode,{node,formatPrice,book,actions:{cancel:id=>advanced?.cancel(id),rebase:id=>advanced?.rebase(id)},renderList,redraw});
  }
  external?.render(listNode,doc);advanced?.decorate();
 }
 function notify(text,id,skipAdvanced=false){if(!skipAdvanced)advanced?.fire(id,text);let sent=false;if(win.Notification?.permission==='granted')try{new win.Notification('Lumen 提醒',{body:text,tag:'lumen-alert-'+id,requireInteraction:advanced?.ringing(id)||false});sent=true;}catch{}if(!sent)toast(text);}
 function requestPermission(){
  const Notification=win.Notification;if(!Notification||Notification.permission!=='default'||permissionRequests.has(win))return;
  permissionRequests.add(win);
  try{if(win.localStorage.getItem('lumen.alert-permission-requested.v1'))return;win.localStorage.setItem('lumen.alert-permission-requested.v1','true');}catch{}
  // Only called directly by the user's create action, never by data loading/triggering.
  try{Promise.resolve(Notification.requestPermission()).catch(()=>{});}catch{}
 }
 const menu=$('price-alerts'),onToggle=()=>{if(menu.open){if(cancelList||!appendRows)renderList();ensure();}};menu.addEventListener?.('toggle',onToggle);let savedAdvanced=false;try{savedAdvanced=!!['lumen.alert-defaults.v2','lumen.alert-script-options.v2:'+scope,'lumen.alert-snoozes.v2:'+scope].some(key=>(storage||win.localStorage)?.getItem(key));}catch{}if(book.list().some(r=>r.options)||savedAdvanced)ensure();
 if(deferList&&!book.list().length)cancelList=onWorkspaceIdle(win,renderList);else renderList();
 return {open:async()=>{await ensure();advanced?.open();},createAdvanced:async spec=>{await ensure();await advanced?.ready();return advanced?.create(spec);},configure:async(id,options)=>{await ensure();await advanced?.ready();return advanced?.configure(id,options);},export:async options=>{await ensure();return advanced?.export(options);},import:async(json,options)=>{await ensure();await advanced?.ready();return advanced?.import(json,options);},setDefaults:async options=>{await ensure();return advanced?.setDefaults(options);},alarm:async(action,id,minutes)=>{await ensure();return advanced?.alarm(action,id,minutes);},attach(provider){external=provider;renderList();return {refresh:renderList,permission:requestPermission,notify,detach(){external=null;renderList();}};},list:book.list,get current(){return book.current;},
  createAt(price,condition,{requestNotification=true}={}){
   if(book.current===null)book.baseline(currentPrice());
   // A touch alert must target the price actually printed on the chart, not a hidden sub-cent cursor fraction.
   const level=Number.isFinite(price)&&price>0?Number(formatPrice(price).replaceAll(',','')):NaN;
   const first=book.list().length===0,row=book.add(level,condition);if(!row){toast('请先等待实时价格，并将十字线移入价格区');return null;}
   if(first&&requestNotification)requestPermission();advanced?.applyDefaults(row.id);renderList();redraw();return row;
  },
  remove(id){const exists=book.list().some(r=>r.id===id);advanced?.cancel(id);book.remove(id);renderList();redraw();return exists;},
  rearm(id){const result=book.rearm(id);advanced?.rebase(id);renderList();redraw();return result;},
  setCondition(id,value){const result=book.setCondition(id,value);advanced?.rebase(id);renderList();redraw();return result;},
  baseline(price){book.baseline(price);advanced?.reset();},
  liveTick(event){const extra=advanced?.observe(event)||[],fired=book.observe(event);if(!fired.length)return extra;renderList();redraw();
   for(const row of fired){
    const text=scope+' '+ALERT_CONDITIONS[row.condition]+' '+formatPrice(row.price)+' · 现价 '+formatPrice(event.price);notify(text,row.id);
   }return [...extra,...fired];
  },
  draw(ctx,{width,axisRight,top,bottom,y,color,chipFor},occupied,rows=book.list()){
   const rects=[],tags=[];
   for(const row of rows){
    if(row.options&&row.options.kind!=='price')continue;
    const py=y(row.price);if(py<top||py>bottom)continue;
    const ink=color(row.status==='armed'?'accent':'axis');
    ctx.save();ctx.strokeStyle=ink;ctx.globalAlpha=row.status==='armed'?.8:.4;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(width,py);ctx.stroke();ctx.restore();
    rects.push({left:0,right:width,top:py-2,bottom:py+2,kind:'alert-line'});
    let chip=chipFor?.(row.id);
    for(const dy of chipFor?[]:[0,20,-20,40,-40,60,-60]){
     const box={left:width,right:axisRight-2,top:py+dy-9,bottom:py+dy+9,kind:'alert-chip'};
     if(box.top>=top&&box.bottom<=bottom&&![...occupied,...tags].some(r=>rectsOverlap(box,r,2))){chip=box;break;}
    }
    if(chip){
     ctx.save();ctx.font=numericFont(ctx,color('sans'),11);ctx.fillStyle=color('raised');ctx.beginPath();ctx.roundRect(chip.left,chip.top,chip.right-chip.left,18,3);ctx.fill();ctx.fillStyle=ink;ctx.textAlign='right';ctx.fillText('🔔 '+formatPrice(row.price),axisRight-6,chip.top+13,axisRight-width-8);ctx.restore();
     tags.push(chip);rects.push(chip);
    }
   }
   protection.update(rects);return {tags,rects};
  },
  destroy(){disposed=true;cancelList?.();advanced?.destroy();menu.removeEventListener?.('toggle',onToggle);clearTimeout(toastTimer);protection.destroy();}
 };
}
