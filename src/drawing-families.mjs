import {rayEndpoint} from './drawing-model.mjs';
// Ratio bands follow the public Cypher guide; the .786 target uses ±.02 tolerance.
// https://www.tradingview.com/support/solutions/43000791680-cypher-harmonic-pattern-drawing-tool/
export function cypherRatios(points){const [x,a,b,c,d]=points.map(p=>p[1]),xa=a-x,xc=c-x,ab=Math.abs((a-b)/xa),extension=Math.abs(xc/xa),cd=Math.abs((c-d)/xc),ordered=xa!==0&&xc!==0&&(b-x)*xa>0&&(a-b)*xa>0&&(c-a)*xa>0&&(d-x)*xc>0&&(c-d)*xc>0;return {ab,extension,cd,valid:ordered&&ab>=.382&&ab<=.618&&extension>=1.13&&extension<=1.414&&Math.abs(cd-.786)<=.02};}
export function geometry33(row,v,p,data){const kind=row[0],[A,B=A,C=B]=p,segments=[],texts=[],polygons=[],line=(a,b)=>segments.push([a,b]),path=points=>{for(let i=1;i<points.length;i++)line(points[i-1],points[i]);},mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}),ray=(a,b)=>{const e=rayEndpoint(a.x,a.y,b.x,b.y,v);line(a,{x:e[0],y:e[1]});},levels=row[4]?.levels||[.382,.5,.618,1],arc=(center,r,start=0,sweep=Math.PI*2)=>{const q=[],n=Math.max(12,Math.ceil(72*Math.abs(sweep)/(Math.PI*2)));for(let i=0;i<=n;i++){const angle=start+sweep*i/n;q.push({x:center.x+r*Math.cos(angle),y:center.y+r*Math.sin(angle)});}path(q);};
 if(['希夫叉','改良希夫叉','内叉','叉形扇'].includes(kind)){
  const mid=mix(B,C,.5),origin=kind==='希夫叉'?{x:A.x,y:(A.y+B.y)/2}:kind==='改良希夫叉'||kind==='内叉'?mix(A,B,.5):A;
  if(kind==='叉形扇'){for(const f of [0,.25,.5,.75,1])ray(A,mix(B,C,f));line(B,C);}
  else{const target=kind==='内叉'?C:mid,tines=kind==='内叉'?[mix(A,C,.5),mix(B,C,.5)]:[B,C],dx=target.x-origin.x,dy=target.y-origin.y;ray(origin,target);for(const q of tines)ray(q,{x:q.x+dx,y:q.y+dy});line(...tines);}
 }
 else if(kind==='斐波速度扇'){for(const f of levels){ray(A,{x:B.x,y:A.y+(B.y-A.y)*f});ray(A,{x:A.x+(B.x-A.x)*f,y:B.y});}line(A,B);}
 else if(kind==='斐波速度弧'||kind==='斐波圆'){const r=Math.hypot(B.x-A.x,B.y-A.y),angle=Math.atan2(B.y-A.y,B.x-A.x);for(const f of levels)arc(A,r*Math.abs(f),kind==='斐波圆'?0:angle-Math.PI/2,kind==='斐波圆'?Math.PI*2:Math.PI);line(A,B);}
 else if(kind==='趋势斐波时间'){const dt=data[1][0]-data[0][0];for(const f of [0,1,1.618,2.618,4.236]){const xx=v.x(data[2][0]+dt*f);line({x:xx,y:v.top},{x:xx,y:v.bottom});texts.push([String(f),{x:xx+3,y:v.top+14}]);}line(A,B);}
 else if(kind==='斐波通道'){const dx=B.x-A.x,dy=B.y-A.y,projection=((C.x-A.x)*dx+(C.y-A.y)*dy)/(dx*dx+dy*dy||1),normal={x:C.x-A.x-projection*dx,y:C.y-A.y-projection*dy};for(const f of [0,...levels,1.618,2.618]){const a={x:A.x+normal.x*f,y:A.y+normal.y*f},b={x:B.x+normal.x*f,y:B.y+normal.y*f};ray(a,b);}line(A,C);}
 else if(kind==='斐波楔形'){const r=Math.hypot(B.x-A.x,B.y-A.y),start=Math.atan2(B.y-A.y,B.x-A.x);let sweep=Math.atan2(C.y-A.y,C.x-A.x)-start;while(sweep>Math.PI)sweep-=Math.PI*2;while(sweep< -Math.PI)sweep+=Math.PI*2;line(A,B);line(A,C);for(const f of levels)arc(A,r*Math.abs(f),start,sweep);}
 else if(kind==='江恩正方'){const side=Math.max(Math.abs(B.x-A.x),Math.abs(B.y-A.y)),dx=Math.sign(B.x-A.x)||1,dy=Math.sign(B.y-A.y)||1;for(let i=0;i<=8;i++){const f=i/8;line({x:A.x+dx*side*f,y:A.y},{x:A.x+dx*side*f,y:A.y+dy*side});line({x:A.x,y:A.y+dy*side*f},{x:A.x+dx*side,y:A.y+dy*side*f});}line(A,{x:A.x+dx*side,y:A.y+dy*side});line({x:A.x,y:A.y+dy*side},{x:A.x+dx*side,y:A.y});}
 else if(kind==='圆形')arc(A,Math.hypot(B.x-A.x,B.y-A.y));
 else if(kind==='旋转矩形'){const dx=B.x-A.x,dy=B.y-A.y,d=dx*dx+dy*dy||1,s=((C.x-A.x)*-dy+(C.y-A.y)*dx)/d,n={x:-dy*s,y:dx*s},q=[A,B,{x:B.x+n.x,y:B.y+n.y},{x:A.x+n.x,y:A.y+n.y}];path([...q,A]);polygons.push(q);}
 else if(kind==='圆弧'){
  const d=2*(A.x*(B.y-C.y)+B.x*(C.y-A.y)+C.x*(A.y-B.y));if(Math.abs(d)<1e-6){path([A,B,C]);}else{const aa=A.x*A.x+A.y*A.y,bb=B.x*B.x+B.y*B.y,cc=C.x*C.x+C.y*C.y,center={x:(aa*(B.y-C.y)+bb*(C.y-A.y)+cc*(A.y-B.y))/d,y:(aa*(C.x-B.x)+bb*(A.x-C.x)+cc*(B.x-A.x))/d},angle=q=>Math.atan2(q.y-center.y,q.x-center.x),norm=a=>(a+Math.PI*4)%(Math.PI*2),start=angle(A),middle=norm(angle(B)-start),end=norm(angle(C)-start),sweep=middle<=end?end:end-Math.PI*2;arc(center,Math.hypot(A.x-center.x,A.y-center.y),start,sweep);}
 }
 else if(kind==='荧光笔')path(p);
 else if(kind==='Cypher形态'){path(p);polygons.push([p[0],p[1],p[2]],[p[2],p[3],p[4]]);const r=cypherRatios(data),fmt=n=>Number.isFinite(n)?n.toFixed(3):'—';texts.push(['AB/XA '+fmt(r.ab),mix(p[1],p[2],.5)],['XC/XA '+fmt(r.extension),mix(p[0],p[3],.5)],['CD/XC '+fmt(r.cd)+' · '+(r.valid?'比例匹配':'比例不符'),p[4]]);}
 else if(kind==='预测轨迹'){path([A,B,C]);const r=Math.max(5,Math.abs(B.y-A.y)*.15),q=[B,{x:C.x,y:C.y-r},{x:C.x,y:C.y+r}];polygons.push(q);line(q[0],q[1]);line(q[0],q[2]);texts.push(['预测 · '+((data[2][1]/data[1][1]-1)*100).toFixed(2)+'%',C]);}
 else if(kind==='价格投射'){const d={x:C.x+B.x-A.x,y:C.y+B.y-A.y};line(A,B);line(B,C);line(C,d);const angle=Math.atan2(d.y-C.y,d.x-C.x);for(const delta of [-.5,.5])line(d,{x:d.x-9*Math.cos(angle+delta),y:d.y-9*Math.sin(angle+delta)});texts.push(['投射 '+(v.formatPrice||String)(data[2][1]+data[1][1]-data[0][1]),d]);}
 else return null;
 return {segments,texts,polygons};
}
