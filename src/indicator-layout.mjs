// Keep collected panes and compact cards on the pre-g3c allocation, including
// its price reserve and overflow. Only public panes in a wide technical chart
// need 96px (24px legend + 8px inset + 64px data). No host-type inference:
// desktop mountChart demos are embedded too, so the caller identifies registered public panes.
export function indicatorPaneLayout(height,names,{compact=false,embedded=false,mobile=false,isPublic=()=>false}={}){
 const count=names.length;
 const modern=!compact&&!names.some(name=>name==='OI'||name==='FUNDING')&&names.some(isPublic);
 const pair=compact&&embedded&&count===2;
 const minPrice=Math.min(height-26,Math.max(modern?280:0,Math.ceil(height*(pair?.5:modern&&count>2?.44:.56))));
 const available=Math.max(0,height-26-minPrice);
 const minimum=pair?Math.max(46,Math.min(90,Math.floor(available/2))):compact?90:83;
 const base=count>2?Math.max(compact?46:43,Math.min(54,Math.floor(available/Math.min(count,6)))):count?Math.max(minimum,Math.floor((height-26)*(count===1?.19:.34)/count)):0;
 const sizes=names.map(name=>name==='WALLET_FLOW'?(compact?104:116):name==='FUNDING'?64:embedded&&name==='OI'?(mobile?64:90):modern&&isPublic(name)?Math.max(96,base):base);
 const total=sizes.reduce((a,b)=>a+b,0);
 return {sizes,total,extra:Math.max(0,26+minPrice+total-height)};
}
