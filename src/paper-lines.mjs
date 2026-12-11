import {paperError} from './paper-locale.mjs';
import {paperPrecision,priceText,quantityText,roundStep} from './paper-math.mjs';
export function paperLineRows(state,info={}){const p=state.position,precision=paperPrecision(info,state.last?.close||1),rows=[],base=(typeof info.baseSymbol==='string'?info.baseSymbol:typeof info.symbol==='string'?info.symbol.split(/[ /:-]/)[0]:'').slice(0,16),signed=v=>(v>=0?'+':'')+v.toFixed(2),textPrice=v=>priceText(v,precision);
 if(p){const sign=p.side==='buy'?1:-1,unrealized=sign*p.quantity*((state.last?.close||p.entry)-p.entry),percent=unrealized/(p.entry*p.quantity)*100;rows.push({kind:'entry',price:p.entry,color:unrealized>=0?'up':'down',label:`${p.side==='buy'?'多':'空'} ${quantityText(p.quantity,precision)} ${base} ${signed(unrealized)} USD (${signed(percent)}%)`});for(const kind of ['tp','sl'])if(p[kind]!==null){const target=p[kind],exit=target*(1-sign*state.settings.slippage),pnl=sign*p.quantity*(exit-p.entry)-p.entryFee-exit*p.quantity*state.settings.taker;rows.push({kind,price:target,color:pnl>=0?'up':'down',label:`${kind.toUpperCase()} ${textPrice(target)} · ${signed(pnl)} USD (${signed(pnl/(p.entry*p.quantity)*100)}%)`,editable:true});}if(p.leverage>1)rows.push({kind:'liquidation',price:p.liquidation,color:'down',label:'模拟强平 '+textPrice(p.liquidation)});}
 for(const o of state.orders)if(o.status==='pending')rows.push({kind:'order',id:o.id,price:o.price,color:o.side==='buy'?'up':'down',label:`${o.side==='buy'?'买':'卖'} ${o.type==='limit'?'限价':'止损'} ${textPrice(o.price)} · ${quantityText(o.quantity,precision)} ${base}`,editable:true});return rows;}
export function paperLabelBox(width,y,top,bottom,blocked=[],editable=false){
 const above=y-22,below=y+22;
 if(above<top+32||below>bottom)return null;
 const w=Math.min(240,Math.max(110,width*.48));
 const box=(left,size)=>({left,right:left+size,top:above,bottom:below});
 const overlapsY=r=>above<r.bottom+2&&below>r.top-2;
 for(const left of [8,width*.22,width-w-8]){
  if(left>=0&&left+w<=width&&!blocked.some(r=>overlapsY(r)&&left<r.right+2&&left+w>r.left-2))return box(left,w);
 }
 if(!editable)return null;
 // A narrow pane can have a usable touch target between the preferred slots.
 // Keep the full 44px hit height and truncate the label to the widest free gap.
 let left=8,best;
 function consider(end){
  const size=Math.min(w,width-8-left,end-left);
  if(size>=44&&(!best||size>best.right-best.left))best=box(left,size);
 }
 for(const r of blocked.filter(overlapsY).sort((a,b)=>a.left-b.left)){
  consider(r.left-2);left=Math.max(left,r.right+2);
 }
 consider(width-8);return best||null;
}
export function paperConfirmBox(view,y,left,blocked=[]){
 const width=Math.min(248,view.width-16),height=84;if(width<148||view.bottom-view.top<height+48)return null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),xs=[clamp(left,8,view.width-width-8),8,view.width-width-8],ys=[y+28,y-height-28,y-height/2,view.bottom-height-8,view.top+40];
 for(const top0 of ys)for(const x of xs){const top=clamp(top0,view.top+36,view.bottom-height-8),box={left:x,right:x+width,top,bottom:top+height};if(!blocked.some(r=>box.left<r.right+2&&box.right>r.left-2&&box.top<r.bottom+2&&box.bottom>r.top-2))return box;}return null;
}
// Only top legends overlapping this handle can move its drag floor. A vertical
// rail may also be tagged "legend" by the shared UI cache, but is not a header.
export function paperDragY(view,pointerY,rects,handle={left:8,width:240}){
 const max=Math.max(view.top,view.bottom-24),base=Math.min(max,view.top+36);
 const legends=rects.filter(r=>r.kind==='legend'&&r.right>0&&r.left<view.width&&r.right>handle.left&&r.left<handle.left+handle.width&&r.bottom>view.top&&r.top<Math.min(view.bottom,view.top+100));
 const floor=Math.min(max,Math.max(base,...legends.map(r=>r.bottom+24)));
 return Math.max(floor,Math.min(max,pointerY));
}
export function mountPaperLines({chart,root,getState,modify,undo,canUndo,message=()=>{}}){
 const doc=chart.element.ownerDocument,win=doc.defaultView,canvas=root.getElementById?.('plot')||root.querySelector('#plot')||doc.getElementById('plot'),host=canvas.parentElement,layer=doc.createElement('div'),css=doc.createElement('style');layer.className='paper-line-layer';
 css.textContent='.paper-line-layer{position:absolute;inset:0;pointer-events:none;z-index:5}.paper-line-handle,.paper-line-confirm{position:absolute;box-sizing:border-box;pointer-events:auto;font:11px var(--sans);font-variant-numeric:tabular-nums}.paper-line-handle{height:44px;min-height:44px;max-width:55%;padding:0;border:0;background:transparent;color:var(--ink);touch-action:none;cursor:grab}.paper-line-handle:active{cursor:grabbing}.paper-line-handle span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 6px;border:1px solid var(--line);border-radius:3px;background:var(--panel);color:var(--paper-line-color)}.paper-line-confirm{display:flex;gap:4px;padding:4px;background:var(--panel);border:1px solid var(--line);border-radius:4px;max-width:100%;flex-wrap:wrap;align-content:start;box-shadow:0 4px 12px #0005}.paper-line-confirm button{height:44px;min-height:44px;min-width:64px;background:var(--raised);color:var(--ink);border:1px solid var(--line);border-radius:4px}.paper-line-confirm output{width:100%;height:20px;line-height:20px;white-space:nowrap;color:var(--ink);font-size:12px}.paper-line-layer [hidden]{display:none!important}';host.append(css,layer);
 let overlay,rows=[],view,drag=null,pending=null,closed=false,buttons=[],snapshotState,undoArmed=false,frame=0,confirmBox=null;
 const confirm=doc.createElement('div'),readout=doc.createElement('output'),yes=doc.createElement('button'),no=doc.createElement('button');confirm.className='paper-line-confirm';confirm.hidden=true;confirm.setAttribute('role','group');confirm.setAttribute('aria-label','确认线条修改');yes.type=no.type='button';yes.textContent='✓ 确认';no.textContent='✕ 取消';confirm.append(readout,yes,no);layer.append(confirm);
 let placement,obstacles=[],labelObstacles=[];
 function geometry(row,v){const active=drag||pending,preview=active?.key===row.key,price=preview?active.price:row.price,y=v.project([snapshotState.last.time,price]).y;if(!Number.isFinite(y)||y<v.top+36||y>v.bottom-6)return null;const localLabel=v.localLabel||String;const labelBox=paperLabelBox(v.width,y,v.top,v.bottom,labelObstacles,row.editable);return {row,preview,price,y,left:labelBox?.left??active?.left??8,width:labelBox?labelBox.right-labelBox.left:Math.min(180,v.width*.48),labelBox,ink:v.color(row.color)||'#8b97a3',label:localLabel(preview?row.kind.toUpperCase()+' 新价格 '+priceText(price,paperPrecision(chart.info,snapshotState.last?.close||price)):row.label)};}
 function placeHandle(g){const button=buttons.find(b=>b.dataset.paperKey===g.row.key);if(!button)return;const hidden=drag?.key===g.row.key?false:(!g.labelBox&&!g.preview)||placement?.tool!=='平移';if(button.hidden!==hidden)button.hidden=hidden;button.style.left=g.left+'px';button.style.top=(g.y-22)+'px';button.style.width=g.width+'px';button.style.setProperty('--paper-line-color',g.ink);button.firstChild.textContent=g.label;return !hidden;}
 // UI state is complete BEFORE hidden=false. Neither the first visible frame nor
 // pointerup relies on the canvas overlay ever being called by the renderer.
 function presentActive(){const active=drag||pending;if(!active||!view){confirm.hidden=true;confirmBox=null;return;}const row=rows.find(r=>r.key===active.key),g=row&&geometry(row,view);if(!g){confirm.hidden=true;confirmBox=null;return;}placeHandle(g);active.left=g.left;readout.textContent=(row.kind==='order'?'挂单':row.kind.toUpperCase())+' 新价格 '+priceText(active.price,paperPrecision(chart.info,snapshotState.last?.close||active.price));confirmBox=paperConfirmBox(view,g.y,g.left,obstacles);if(!confirmBox){confirm.hidden=true;return;}confirm.style.left=confirmBox.left+'px';confirm.style.top=confirmBox.top+'px';confirm.style.width=(confirmBox.right-confirmBox.left)+'px';confirm.style.height=(confirmBox.bottom-confirmBox.top)+'px';confirm.hidden=false;}
 function draw(ctx,v){
  view=v;placement=v.placement??canvas.lumenView;
  obstacles=(placement?.protectedRects||[]).filter(r=>['legend','recent-candle','drawing-toolbar','last-price-band'].includes(r.kind));
  if(placement?.plotLeft>0)obstacles.push({left:0,right:placement.plotLeft,top:v.top,bottom:v.bottom,kind:'drawing-toolbar'});
  labelObstacles=obstacles.filter(r=>r.kind!=='last-price-band');
  const rects=[],geometries=[];ctx.font='11px sans-serif';ctx.lineWidth=1;ctx.setLineDash([4,4]);for(const row of rows){const g=geometry(row,v);if(!g){const button=buttons.find(b=>b.dataset.paperKey===row.key);if(button&&drag?.key!==row.key&&!button.hidden)button.hidden=true;continue;}const {y,left,width,ink,label}=g;ctx.strokeStyle=ink;ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(v.width,y);ctx.stroke();rects.push({left:0,right:v.width,top:y-16,bottom:y+3,kind:'plugin-custom'});geometries.push({key:row.key,kind:row.kind,id:row.id,price:g.price,y,left,width});if(row.editable){if(placeHandle(g))rects.push({left,right:left+width,top:y-22,bottom:y+22,kind:'paper-handle'});}else if(g.labelBox){ctx.save();ctx.beginPath();ctx.rect(left,y-18,v.width*.54,18);ctx.clip();ctx.fillText(label,left,y-4);ctx.restore();}}
  presentActive();if(confirmBox&&!confirm.hidden)rects.push({...confirmBox,kind:'paper-confirm'});layer.geometry=geometries;return rects;
 }
 function install(){if(closed)return;overlay?.dispose();overlay=chart.plugins.use({id:'lumen-paper-lines',setup(api){api.addOverlay({draw});}});}
 function cancelFrame(){if(frame)win.cancelAnimationFrame(frame);frame=0;}
 function requestDraw(){if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;install();});}
 function flushDraw(){cancelFrame();install();}
 function cancel(){cancelFrame();drag=pending=null;confirm.hidden=true;confirmBox=null;chart.fadeMarkers?.(false);update();}
 yes.onclick=()=>{if(!pending)return;try{modify(pending.kind,pending.id,pending.price);undoArmed=true;message('线条已修改');cancel();canvas.focus?.({preventScroll:true});}catch(e){message(e.message,true);readout.textContent=paperError(e);}};no.onclick=()=>{cancel();canvas.focus?.({preventScroll:true});};
 function move(e){if(!drag||drag.pointerId!==e.pointerId)return false;e.preventDefault();const y=paperDragY(view,e.clientY-drag.rect.top,obstacles,drag),price=view.unproject({x:0,y})[1];drag.price=roundStep(price,paperPrecision(chart.info,snapshotState.last?.close||price).tick);presentActive();return true;}
 function update(){if(closed)return;snapshotState=getState();rows=paperLineRows(snapshotState,chart.info).map(r=>({...r,key:r.kind+':'+(r.id||'position')}));if((drag||pending)&&!rows.some(r=>r.key===(drag||pending).key)){cancelFrame();drag=pending=null;confirm.hidden=true;confirmBox=null;chart.fadeMarkers?.(false);}const oldButtons=new Map(buttons.map(b=>[b.dataset.paperKey,b]));buttons=[];
  for(const row of rows)if(row.editable){let button=oldButtons.get(row.key);if(button){oldButtons.delete(row.key);button.paperRow=row;buttons.push(button);continue;}button=doc.createElement('button');button.paperRow=row;const label=doc.createElement('span');button.type='button';button.className='paper-line-handle';button.dataset.paperKey=row.key;button.dataset.paperKind=row.kind;button.setAttribute('aria-label','拖动模拟 '+(row.kind==='order'?'挂单':row.kind.toUpperCase())+' 线');button.append(label);button.hidden=true;
   button.onpointerdown=e=>{if(e.button!==0||drag||pending||!view||canvas.lumenView?.tool!=='平移')return;e.preventDefault();e.stopPropagation();drag={...button.paperRow,rect:canvas.getBoundingClientRect(),pointerId:e.pointerId,left:parseFloat(button.style.left)||8,width:parseFloat(button.style.width)||240};button.setPointerCapture(e.pointerId);chart.fadeMarkers?.(true);};
   button.onpointermove=e=>{if(move(e))requestDraw();};button.onpointerup=e=>{if(!drag||drag.pointerId!==e.pointerId)return;e.preventDefault();e.stopPropagation();move(e);pending=drag;drag=null;presentActive();flushDraw();};button.onpointercancel=cancel;layer.append(button);buttons.push(button);
  }
  for(const b of oldButtons.values())b.remove();if(view)for(const row of rows){const g=geometry(row,view);if(g)placeHandle(g);}presentActive();if(rows.length){if(drag)requestDraw();else flushDraw();}else{cancelFrame();overlay?.dispose();overlay=null;layer.geometry=[];}
 }
 function key(e){if(e.key==='Escape'&&(drag||pending)){e.preventDefault();e.stopImmediatePropagation();cancel();}else if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&undoArmed&&canUndo()&&!e.composedPath().some(n=>n.matches?.('input,textarea,select,[contenteditable=true]'))&&canvas.lumenView?.tool==='平移'){e.preventDefault();e.stopImmediatePropagation();try{undo();message('已撤销线条修改');cancel();}catch(error){message(error.message,true);}}}
 const disarm=e=>{if(e.composedPath().includes(canvas)&&!drag&&!pending)undoArmed=false;};root.addEventListener('pointerdown',disarm,true);root.addEventListener('keydown',key,true);return {update,cancel,get pending(){return pending;},destroy(){closed=true;cancelFrame();root.removeEventListener('pointerdown',disarm,true);root.removeEventListener('keydown',key,true);chart.fadeMarkers?.(false);overlay?.dispose();layer.remove();css.remove();}};
}
