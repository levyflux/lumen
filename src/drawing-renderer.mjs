import {expandedPoints} from './drawing-catalog.mjs';
import {numericFont} from './numeric-font.mjs';
import {longtailKinds,drawingBefore} from './drawings.mjs';
import {isPosition,positionSize,drawingBounds,rayEndpoint} from './drawing-model.mjs';
const optionalKinds=[...longtailKinds,'斐波那契','平行通道','延长线','文字','箭头','测量','箭头标记'];
let extras,pending;
export function loadDrawingTools(){return pending??=import('./drawing-extras.mjs').then(m=>extras=m).catch(error=>{pending=undefined;throw error;});}
export function renderDrawingLayer(ctx,rows,view,selected=-1,preview=null){
  const {x,y,width,top,bottom,color,formatPrice,axisRight}=view,rects=[],tags=[],chips=[],diagnostics=[];
  const stroke=(ax,ay,bx,by,ink)=>{ctx.strokeStyle=ink;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();};
  if(rows.length){ctx.save();ctx.font=numericFont(ctx,color('sans'),11);}
  for(let i=0;i<rows.length;i++){
    const row=i===selected&&preview?preview:rows[i];if(row[4]?.hidden||!drawingBefore(row,view.until))continue;const [kind,a,b,label,style]=row,active=i===selected;
    const ink=color(style?.color||'accent'),ax=x(a[0]),ay=y(a[1]),bx=x(b[0]),by=y(b[1]),handles=[],points=expandedPoints(row);
    // Restore/API imports load their real painter before submitting geometry.
    if(!extras&&(points||optionalKinds.includes(kind))){loadDrawingTools().then(()=>view.onReady?.()).catch(()=>{});continue;}
    const boxes=drawingBounds(row,view).filter(r=>r.right>r.left&&r.bottom>r.top);rects.push(...boxes);
    ctx.save();ctx.beginPath();ctx.rect(0,top,width,bottom-top);ctx.clip();ctx.textAlign='left';ctx.lineWidth=style?.width||(active?1.5:1);ctx.setLineDash(style?.style==='dashed'?[5,4]:[]);
    if(isPosition(kind)){
      const p=label,left=Math.max(1,Math.min(ax,bx)),right=Math.min(width-2,Math.max(ax,bx)),ty=y(p.tp),sy=y(p.sl);
      const math=positionSize(kind==='多头仓位'?'long':'short',a[1],p.tp,p.sl,p.account,p.risk);
      for(const [price,yy,tone,title] of [[p.tp,ty,'up','TP'],[p.sl,sy,'down','SL']]){
        ctx.save();ctx.fillStyle=color(tone);ctx.globalAlpha=.12;ctx.fillRect(left,Math.min(ay,yy),Math.max(0,right-left),Math.abs(ay-yy));ctx.restore();
        stroke(left,yy,right,yy,color(tone));
        const zoneTop=Math.max(top+24,Math.min(ay,yy)+2),zoneBottom=Math.min(bottom-2,Math.max(ay,yy)-2);
        if(right-left>65&&zoneBottom-zoneTop>14){
          const headline=title+' '+formatPrice(price),rr=title==='TP'&&math?'R:R '+math.rr.toFixed(2):'';
          const combined=rr&&ctx.measureText(headline+' · '+rr).width<=right-left-10;
          const ticks=Math.abs(price-a[1])/10**-(view.pricePrecision??2),lines=[headline+(combined?' · '+rr:''),(title==='TP'?'+':'−')+(Math.abs(price/a[1]-1)*100).toFixed(2)+'% · '+Math.abs(price-a[1]).toFixed(2)+' '+(view.localLabel?.('点')??'点'),ticks.toFixed(0)+' ticks'];
          if(rr&&!combined)lines.splice(1,0,rr);
          const visible=lines.filter(text=>ctx.measureText(text).width<=right-left-10).slice(0,Math.floor((zoneBottom-zoneTop)/14));
          ctx.fillStyle=color('ink');const baseline=(zoneTop+zoneBottom-visible.length*14)/2+11;
          visible.forEach((text,n)=>ctx.fillText(text,left+5,baseline+n*14));
        }
      }
      stroke(left,ay,right,ay,ink);
      handles.push({handle:1,x:ax,y:ay},{handle:2,x:bx,y:ay},{handle:3,x:ax,y:ty},{handle:4,x:ax,y:sy});
    }else if((points||optionalKinds.includes(kind))&&extras?.renderExtra(ctx,row,view,ink)){
      if(points)points.forEach((p,i)=>handles.push({handle:i+1,x:x(p[0]),y:y(p[1])}));
      else{handles.push({handle:1,x:ax,y:ay});if(!['文字','箭头标记','水平射线','交叉线'].includes(kind))handles.push({handle:2,x:bx,y:by});if(['平行通道','安德鲁斯叉','斐波扩展','三角形'].includes(kind))handles.push({handle:3,x:x(label[0]),y:y(label[1])});}
    }else {
      if(kind==='水平线')stroke(0,ay,width,ay,ink);
      else if(kind==='垂直线')stroke(ax,top,ax,bottom,ink);
      else if(kind==='矩形'){ctx.strokeStyle=ink;ctx.strokeRect(ax,ay,bx-ax,by-ay);}
      else if(kind==='射线'){
        const [edge,yy]=rayEndpoint(ax,ay,bx,by,view);stroke(ax,ay,edge,yy,ink);
      }else stroke(ax,ay,bx,by,ink);
      handles.push({handle:1,x:ax,y:ay});if(!['水平线','垂直线','文字'].includes(kind))handles.push({handle:2,x:bx,y:by});
    }
    if(active&&!style?.locked)for(const h of handles){ctx.beginPath();ctx.arc(h.x,h.y,view.touch?7:4,0,Math.PI*2);ctx.fillStyle=color('panel');ctx.fill();ctx.strokeStyle=ink;ctx.stroke();}
    ctx.restore();
    if(view.deferTags){
      for(const [value,tone] of isPosition(kind)?[[a[1],ink],[label.tp,color('up')],[label.sl,color('down')]]:kind==='水平线'?[[a[1],ink]]:[]){const yy=y(value);if(yy>=top&&yy<=bottom)chips.push({kind:'drawing-price',y:yy,value,color:tone,priority:60});}
    }
    if(!view.deferTags&&kind==='水平线'&&ay>=top+9&&ay<=bottom-9){
      const box={left:width,right:axisRight-2,top:ay-9,bottom:ay+9,kind:'drawing-price'};tags.push(box);rects.push(box);
      ctx.save();ctx.fillStyle=ink;ctx.beginPath();ctx.roundRect(width,ay-9,axisRight-width-2,18,3);ctx.fill();ctx.fillStyle=color('price-label-ink');ctx.textAlign='right';ctx.fillText(formatPrice(a[1]),axisRight-6,ay+4,axisRight-width-8);ctx.restore();
    }
    diagnostics.push({index:i,kind,anchors:structuredClone(row),handles:handles.filter(h=>h.x>=0&&h.x<=width&&h.y>=top&&h.y<=bottom),boxes});
  }
  if(rows.length)ctx.restore();
  return {rects,tags,chips,diagnostics};
}
