import {geometry45} from './drawing45.mjs';
import {geometry34} from './drawing34.mjs';
import {geometry33} from './drawing-families.mjs';
import {expandedTools,expandedPoints} from './drawing-catalog.mjs';
import {rayEndpoint} from './drawing-model.mjs';
export {expandedTools,expandedPoints};
const ratio=(a,b)=>b?Math.abs(a/b).toFixed(3):'—';
export function expandedGeometry(row,v){
 const data=expandedPoints(row);if(!data)return null;
 const kind=row[0],p=data.map(([t,price])=>({x:v.x(t),y:v.y(price)})),[A,B=A]=p,segments=[],texts=[],polygons=[],line=(a,b)=>segments.push([a,b]),text=(s,q)=>texts.push([s,q]),path=points=>{for(let i=1;i<points.length;i++)line(points[i-1],points[i]);},lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
 if(kind==='江恩扇'){for(const r of [1/8,1/4,1/3,1/2,1,2,3,4,8]){const q={x:B.x,y:A.y+(B.y-A.y)*r},e=rayEndpoint(A.x,A.y,q.x,q.y,v);line(A,{x:e[0],y:e[1]});const label=lerp(A,q,.65);text(r>=1?r+':1':'1:'+Math.round(1/r),label);}}
 else if(kind==='江恩箱'){for(const f of [0,.25,.5,.75,1]){line({x:A.x,y:A.y+(B.y-A.y)*f},{x:B.x,y:A.y+(B.y-A.y)*f});line({x:A.x+(B.x-A.x)*f,y:A.y},{x:A.x+(B.x-A.x)*f,y:B.y});}line(A,B);line({x:A.x,y:B.y},{x:B.x,y:A.y});}
 else if(['艾略特推动浪','艾略特调整浪','XABCD谐波','ABCD形态','三驱动','头肩形态','三角整理'].includes(kind)){
  path(p);const labels=({'艾略特推动浪':['0','1','2','3','4','5'],'艾略特调整浪':['0','A','B','C'],'XABCD谐波':['X','A','B','C','D'],'ABCD形态':['A','B','C','D'],'三驱动':['0','1','A','2','B','3','C'],'头肩形态':['起点','左肩','颈1','头','颈2','右肩','终点'],'三角整理':['A','B','C','D','E','F']})[kind];p.forEach((q,i)=>text(labels[i],{x:q.x+4,y:q.y-8}));
  if(['XABCD谐波','ABCD形态','三驱动'].includes(kind))for(let i=2;i<p.length;i++){line(p[i-2],p[i]);text(ratio(data[i][1]-data[i-1][1],data[i-1][1]-data[i-2][1]),lerp(p[i-1],p[i],.5));}
  if(['XABCD谐波'].includes(kind)){polygons.push([p[0],p[1],p[2]],[p[2],p[3],p[4]]);text('D/XA '+ratio(data[4][1]-data[0][1],data[1][1]-data[0][1]),lerp(p[0],p[4],.5));}
  if(kind==='头肩形态')line(p[2],p[4]);
  if(kind==='三角整理'){line(p[0],p[4]);line(p[1],p[5]);}
 }
 else if(kind==='周期线'){const dx=Math.abs(B.x-A.x);if(dx>=2)for(let i=0;i<Math.min(200,Math.ceil(v.width/dx)+1);i++){const xx=A.x+i*dx;if(xx>v.width)break;line({x:xx,y:v.top},{x:xx,y:v.bottom});if(i%2===0)text(String(i),{x:xx+3,y:v.top+14});}}
 else if(kind==='正弦线'){const dx=B.x-A.x,mid=(A.y+B.y)/2,amp=(A.y-B.y)/2;if(Math.abs(dx)>.01){const steps=Math.min(300,Math.max(32,Math.ceil(Math.abs(dx)/3))),q=[];for(let i=0;i<=steps;i++){const t=i/steps;q.push({x:A.x+dx*t,y:mid+amp*Math.cos(t*Math.PI*2)});}path(q);}}
 else if(kind==='回归趋势'){
  const bars=v.barsInRange?.(data[0][0],data[1][0])||[],n=bars.length;
  if(n<3){line(A,B);text('回归趋势 · 需至少3根K线',A);}else{let sy=0,sxy=0;for(let i=0;i<n;i++){sy+=bars[i][1];sxy+=i*bars[i][1];}const mid=(n-1)/2,sxx=n*(n*n-1)/12,slope=(sxy-mid*sy)/sxx,intercept=sy/n-slope*mid;let variance=0;for(let i=0;i<n;i++)variance+=(bars[i][1]-intercept-slope*i)**2;const sd=Math.sqrt(variance/n),t0=bars[0][0],t1=bars.at(-1)[0],coords=f=>[{x:v.x(t0),y:v.y(intercept+f*sd)},{x:v.x(t1),y:v.y(intercept+slope*(n-1)+f*sd)}];for(const f of [-1,0,1])line(...coords(f));polygons.push([...coords(-1),...coords(1).reverse()]);text('OLS ±1σ',coords(1)[1]);}
 }
 else if(['路径','折线'].includes(kind)){path(p);if(kind==='路径'&&p.length>1){const a=p.at(-2),b=p.at(-1),angle=Math.atan2(b.y-a.y,b.x-a.x);for(const d of [-.5,.5])line(b,{x:b.x-9*Math.cos(angle+d),y:b.y-9*Math.sin(angle+d)});}}
 else if(kind==='曲线'||kind==='双曲线'){
  const q=[],n=64;for(let i=0;i<=n;i++){const t=i/n,u=1-t;q.push(kind==='曲线'?{x:u*u*A.x+2*u*t*p[1].x+t*t*p[2].x,y:u*u*A.y+2*u*t*p[1].y+t*t*p[2].y}:{x:u**3*A.x+3*u*u*t*p[1].x+3*u*t*t*p[2].x+t**3*p[3].x,y:u**3*A.y+3*u*u*t*p[1].y+3*u*t*t*p[2].y+t**3*p[3].y});}path(q);
 }
 else if(kind==='价格便签'||kind==='旗标'){
  const label=(row[3]||v.localLabel?.(kind)||kind)+(kind==='价格便签'?' @ '+(v.formatPrice||String)(data[0][1]):'');text(label,{x:A.x+5,y:A.y-12});line(A,{x:A.x,y:A.y-25});if(kind==='旗标')polygons.push([{x:A.x,y:A.y-25},{x:A.x+20,y:A.y-18},{x:A.x,y:A.y-12}]);
 }
 else if(kind.startsWith('向')){const delta=({'向上箭头':[0,-1],'向下箭头':[0,1],'向左箭头':[-1,0],'向右箭头':[1,0]})[kind];if(!delta)return null;const b={x:A.x+delta[0]*11,y:A.y+delta[1]*11},a={x:A.x-delta[0]*10,y:A.y-delta[1]*10},angle=Math.atan2(delta[1],delta[0]);line(a,b);for(const d of [-.6,.6])line(b,{x:b.x-9*Math.cos(angle+d),y:b.y-9*Math.sin(angle+d)});}
 else if(kind==='勾号')path([{x:A.x-9,y:A.y},{x:A.x-2,y:A.y+7},{x:A.x+10,y:A.y-8}]);
 else if(kind==='叉号'){line({x:A.x-8,y:A.y-8},{x:A.x+8,y:A.y+8});line({x:A.x-8,y:A.y+8},{x:A.x+8,y:A.y-8});}
 else if(kind==='星标'){const q=[];for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,r=i%2?5:11;q.push({x:A.x+r*Math.cos(angle),y:A.y+r*Math.sin(angle)});}path([...q,q[0]]);polygons.push(q);}
 else return geometry33(row,v,p,data)||geometry34(row,v,p,data)||geometry45(row,v,p,data);
 return {segments,texts,polygons};
}
export function shiftExpanded(row,handle,point,translate){const points=expandedPoints(row);if(!points)return null;const next=structuredClone(row),changed=handle?points.map((p,i)=>i===handle-1?point:p):points.map(translate);next[1]=changed[0];next[2]=changed[1]||changed[0];if(expandedTools[row[0]]!==1)next[3]=changed.slice(2);return next;}
