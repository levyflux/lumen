// Frozen oracle transcribed from the pre-g3c rc.15 src/app.js pane allocation
// (backup Lumen-0.6.2-rc.15.bak-20261203-193955). Keep the constants/rounding,
// especially minPrice and extra, rather than comparing only pane sizes.
export function preG3cPaneLayout(viewportHeight,paneNames,{compact=false,embedded=false,mobile=false}={}){
 const paneCount=paneNames.length;
 const compactPair=compact&&embedded&&paneCount===2;
 const minPriceHeight=Math.min(viewportHeight-26,Math.ceil(viewportHeight*(compactPair?.5:.56)));
 const availableHeight=Math.max(0,viewportHeight-26-minPriceHeight);
 const paneMinimum=compactPair?Math.max(46,Math.min(90,Math.floor(availableHeight/2))):compact?90:83;
 const basePaneHeight=paneCount>2?Math.max(compact?46:43,Math.min(54,Math.floor(availableHeight/Math.min(paneCount,6)))):paneCount?Math.max(paneMinimum,Math.floor((viewportHeight-26)*(paneCount===1?.19:.34)/paneCount)):0;
 const sizes=paneNames.map(name=>name==='WALLET_FLOW'?(compact?104:116):name==='FUNDING'?64:embedded&&name==='OI'?(mobile?64:90):basePaneHeight);
 const total=sizes.reduce((a,b)=>a+b,0);
 return {sizes,total,extra:Math.max(0,26+minPriceHeight+total-viewportHeight)};
}
