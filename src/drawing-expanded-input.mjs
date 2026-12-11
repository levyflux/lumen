import {capturePattern} from './drawing34.mjs';
import {constrainPoint} from './drawing-model.mjs';
import {expandedTools,expandedPoints,shiftExpanded} from './drawing-expanded.mjs';
export {shiftExpanded};
// This optional controller consumes plot events only while an expanded tool is
// selected. Select-mode pan/handle editing remains owned by the chart workspace.
export function mountExpandedInput({canvas,picker,book,getView,select,redraw,editText,hint}){
 const win=canvas.ownerDocument.defaultView;let points=[],hover=null,preview=null,down=null;
 const describe=()=>{if(hint&&picker.value in expandedTools){const n=expandedTools[picker.value];hint.textContent=picker.value+' · '+points.length+(n?'/'+n+' 点 · Esc 取消':' 点 · Enter / 双击完成 · Esc 取消');}};
 const reset=()=>{points=[];hover=null;preview=null;down=null;describe();redraw();};
 const make=(kind,p)=>[kind,p[0],p[1]||p[0],expandedTools[kind]===1?kind:p.slice(2)];
 function finish(){if(points.length<2)return;let row=make(picker.value,points);if(picker.value==='K线复制'){row=capturePattern(row,getView());if(!row){reset();hint.textContent='请选择1至200根已加载K线';return;}}book.edit(book.rows.length,row);select(book.rows.length-1);reset();}
 function consume(e){e.preventDefault();e.stopImmediatePropagation();}
 function project(e){const v=getView(),r=canvas.getBoundingClientRect();if(!v)return null;let x=e.clientX-r.left,y=e.clientY-r.top;if(e.shiftKey&&points.length){const a=points.at(-1),q=constrainPoint({x:v.x(a[0]),y:v.y(a[1])},{x,y});x=q.x;y=q.y;}if(x<0||x>=v.width||y<v.top||y>v.bottom)return null;return v.pointAt(x,y,e.ctrlKey||e.metaKey,e.shiftKey);}
 function onDown(e){if(!(picker.value in expandedTools)||e.button!==0)return;consume(e);down={id:e.pointerId,x:e.clientX,y:e.clientY};if(picker.value==='荧光笔'){const p=project(e);points=p?[p]:[];}canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});}
 function onMove(e){if(!(picker.value in expandedTools))return;consume(e);hover=project(e);const kind=picker.value;if(kind==='荧光笔'&&down&&hover&&points.length<512){const v=getView(),p=points.at(-1);if(!p||Math.hypot(v.x(p[0])-v.x(hover[0]),v.y(p[1])-v.y(hover[1]))>=2)points.push(hover);}if(points.length&&hover){let p=[...points,hover];const n=expandedTools[kind];while(n&&p.length<n)p.push(hover);preview=make(kind,p);}redraw();}
 function onUp(e){if(!down||e.pointerId!==down.id)return;consume(e);const point=project(e),kind=picker.value;if(e.type!=='pointerup'){reset();return;}down=null;if(kind==='荧光笔'){const last=points.at(-1);if(point&&points.length<512&&(!last||point[0]!==last[0]||point[1]!==last[1]))points.push(point);if(points.length>=2)finish();else reset();return;}if(!point)return;
  if(expandedTools[kind]===1){if(kind==='锚定VWAP'){const v=getView(),sample=v.barsInRange?.(point[0]-(v.intervalMs||60000),point[0]+(v.intervalMs||60000))||[],bar=sample.sort((a,b)=>Math.abs(a[0]-point[0])-Math.abs(b[0]-point[0]))[0];if(bar&&bar.length>=6){point[0]=bar[0];point[1]=(bar[3]+bar[4]+bar[1])/3;}}if(kind==='价格便签'||kind==='旗标'){editText(point,-1,kind);return;}book.edit(book.rows.length,make(kind,[point]));select(book.rows.length-1);redraw();return;}
  // The second release in a double-click finalizes paths without adding a duplicate.
  const prev=points.at(-1);if(!prev||prev[0]!==point[0]||prev[1]!==point[1])points.push(point);
  describe();if(points.length===expandedTools[kind]||points.length===512)finish();else onMove(e);
 }
 function onDouble(e){if(!(picker.value in expandedTools))return;consume(e);if(!expandedTools[picker.value])finish();}
 function onKey(e){if(!(picker.value in expandedTools))return;if(e.key==='Escape'){consume(e);reset();picker.value='平移';picker.dispatchEvent(new win.Event('change'));}else if(e.key==='Enter'&&!expandedTools[picker.value]){consume(e);finish();}else if(e.key==='Backspace'&&points.length){consume(e);points.pop();preview=null;redraw();}}
 picker.addEventListener('change',reset);
 const listeners=[['pointerdown',onDown],['pointermove',onMove],['pointerup',onUp],['pointercancel',onUp],['dblclick',onDouble],['keydown',onKey]];for(const [name,fn]of listeners)canvas.addEventListener(name,fn,true);
 return {get preview(){return preview;},destroy(){for(const [name,fn]of listeners)canvas.removeEventListener(name,fn,true);picker.removeEventListener('change',reset);}};
}
