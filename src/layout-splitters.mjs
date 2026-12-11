// Pairwise track edits preserve all other tracks. Quantize before committing so
// ResizeObserver delivery and repeated identical pointer coordinates are harmless.
export function resizeTracks(weights,index,pixels,total,minPixels=80){
 if(!Number.isFinite(total)||total<=0||index<0||index>=weights.length-1)return weights.slice();
 const sum=weights[index]+weights[index+1],min=Math.min(sum/2,Math.max(.05,Math.min(minPixels/total,.8/weights.length)));
 const a=Math.max(min,Math.min(sum-min,weights[index]+pixels/total));
 return weights.map((v,i)=>Math.round((i===index?a:i===index+1?sum-a:v)*1e6)/1e6);
}
export function splitterKey(key,{shift=false,total=1000}={}){return key==='Home'?-total:key==='End'?total:['ArrowLeft','ArrowUp'].includes(key)?-(shift?60:10):['ArrowRight','ArrowDown'].includes(key)?(shift?60:10):null;}
export function mountLayoutSplitters({grid,api,enabled}){
 const doc=grid.ownerDocument,win=doc.defaultView,layer=doc.createElement('div'),style=doc.createElement('style');layer.className='layout-splitters';style.textContent='.lumen-layout-grid{position:relative}.layout-splitters{position:absolute;inset:0;pointer-events:none;z-index:8}.layout-splitter{position:absolute;pointer-events:auto;touch-action:none;outline:none}.layout-splitter::after{content:"";position:absolute;background:var(--line,#263039)}.layout-splitter[data-axis=cols]{width:12px;transform:translateX(-50%);cursor:col-resize}.layout-splitter[data-axis=rows]{height:12px;transform:translateY(-50%);cursor:row-resize}.layout-splitter[data-axis=cols]::after{left:5px;width:2px;inset-block:0}.layout-splitter[data-axis=rows]::after{top:5px;height:2px;inset-inline:0}.layout-splitter:focus-visible{outline:2px solid var(--accent,#5b9cff);outline-offset:-2px}.layout-splitter:hover::after,.layout-splitter:focus-visible::after{background:var(--accent)}@media(pointer:coarse){.layout-splitter[data-axis=cols]{width:44px}.layout-splitter[data-axis=cols]::after{left:21px}.layout-splitter[data-axis=rows]{height:44px}.layout-splitter[data-axis=rows]::after{top:21px}}';grid.append(style,layer);
 let key='',items=[],drag,frame=0,pending,lastTap=null,closed=false;
 function commit(){frame=0;if(pending&&!closed){const value=pending;pending=null;api.setSplits(value);}}
 function queue(weights){pending=weights;if(!frame)frame=win.requestAnimationFrame(commit);}
 function reset(axis){const s=api.state;queue({...s.weights,[axis]:s.weights[axis].map(()=>1/s.weights[axis].length)});}
 function update(s=api.state){if(closed)return;const on=enabled(),next=JSON.stringify([s.grid,on]);layer.hidden=!on;if(next!==key){key=next;items=[];layer.replaceChildren();if(on)for(const axis of ['cols','rows'])for(let i=0;i<s.grid[axis]-1;i++){
  const other=axis==='cols'?'rows':'cols';for(let n=0;n<s.grid[other];n++){
   const a=axis==='cols'?s.grid.areas[n][i]:s.grid.areas[i][n],b=axis==='cols'?s.grid.areas[n][i+1]:s.grid.areas[i+1][n];if(a===b)continue;
   const node=doc.createElement('div');node.className='layout-splitter';node.dataset.axis=axis;node.dataset.index=String(i);node.tabIndex=0;node.setAttribute('role','separator');node.setAttribute('aria-label',(axis==='cols'?'列':'行')+'分隔条 '+(i+1));node.setAttribute('aria-orientation',axis==='cols'?'vertical':'horizontal');
   node.onpointerdown=e=>{if(e.button!==0||drag)return;e.preventDefault();e.stopPropagation();const r=grid.getBoundingClientRect();drag={id:e.pointerId,axis,index:i,at:axis==='cols'?e.clientX:e.clientY,other:axis==='cols'?e.clientY:e.clientX,weights:api.state.weights,total:axis==='cols'?r.width:r.height};node.setPointerCapture(e.pointerId);};
   node.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;e.preventDefault();const delta=(axis==='cols'?e.clientX:e.clientY)-drag.at;queue({...drag.weights,[axis]:resizeTracks(drag.weights[axis],i,delta,drag.total,axis==='cols'?140:100)});};
   node.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(frame){win.cancelAnimationFrame(frame);commit();}const at=axis==='cols'?e.clientX:e.clientY;if(Math.abs(at-d.at)<6){if(lastTap&&lastTap.node===node&&e.timeStamp-lastTap.time<350){reset(axis);lastTap=null;}else lastTap={node,time:e.timeStamp};}};
   node.onpointercancel=e=>{if(drag&&drag.id!==e.pointerId)return;drag=null;pending=null;if(frame)win.cancelAnimationFrame(frame);frame=0;};node.ondblclick=e=>{e.preventDefault();reset(axis);};
   node.onkeydown=e=>{const r=grid.getBoundingClientRect(),total=axis==='cols'?r.width:r.height,delta=splitterKey(e.key,{shift:e.shiftKey,total});if(delta===null)return;e.preventDefault();e.stopPropagation();const weights=api.state.weights;queue({...weights,[axis]:resizeTracks(weights[axis],i,delta,total,axis==='cols'?140:100)});};layer.append(node);items.push({node,axis,other,i,n});
  }
 }}
 if(!items.length)return;
 const width=grid.clientWidth,height=grid.clientHeight;
 for(const {node,axis,other,i,n}of items){const w=s.weights[axis],v=s.weights[other],offset=w.slice(0,i+1).reduce((a,b)=>a+b,0),start=v.slice(0,n).reduce((a,b)=>a+b,0);Object.assign(node.style,axis==='cols'?{left:offset*100+'%',top:start*100+'%',height:v[n]*100+'%'}:{top:offset*100+'%',left:start*100+'%',width:v[n]*100+'%'});const pair=w[i]+w[i+1],min=Math.min(pair/2,Math.max(.05,Math.min((axis==='cols'?140:100)/(axis==='cols'?width:height),.8/w.length)));node.setAttribute('aria-valuenow',String(Math.round(w[i]/pair*100)));node.setAttribute('aria-valuemin',String(Math.ceil(min/pair*100)));node.setAttribute('aria-valuemax',String(Math.floor((pair-min)/pair*100)));}}
 return {update,destroy(){closed=true;if(frame)win.cancelAnimationFrame(frame);drag=null;pending=null;layer.remove();style.remove();}};
}
