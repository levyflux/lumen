// A complete browser snapshot: never combine a sheet box from one layout with
// a canvas box from a later layout. Kept free of module closures for evaluate().
export function readSheetSnapshot(dialog,canvas){
 const root=canvas.getRootNode(),r=dialog.getBoundingClientRect(),hit=dialog.querySelector(':scope>.thumb-sheet-grip'),pill=hit?.querySelector('.thumb-grabber'),h=hit?.getBoundingClientRect(),p=pill?.getBoundingClientRect(),header=dialog.querySelector(':scope>header')?.getBoundingClientRect(),c=canvas.getBoundingClientRect(),v=canvas.lumenView,scroll=root.getElementById('plot-scroll'),body=root.querySelector('.lumen-workspace');
 return {
  identity:dialog.id||dialog.className,open:dialog.tagName==='DIALOG'?dialog.open:!dialog.hidden,
  height:r.height,top:r.top,bottom:r.bottom,
  hit:h&&{height:h.height,top:h.top,bottom:h.bottom},pill:p&&{height:p.height,width:p.width},header:header&&{top:header.top,bottom:header.bottom},
  checkboxes:[...dialog.querySelectorAll('input[type=checkbox],input[type=radio]')].map(input=>{const b=input.getBoundingClientRect(),label=input.closest('label')?.getBoundingClientRect();return {width:b.width,height:b.height,hit:label?.height};}),
  price:v?{top:c.top+v.top,bottom:c.top+v.bottom,height:v.bottom-v.top}:null,
  layout:{canvasTop:c.top,canvasHeight:canvas.clientHeight,viewHeight:v?.height,viewTop:v?.top,viewBottom:v?.bottom,scrollHeight:scroll?.clientHeight,reserve:body?.style.getPropertyValue('--thumb-reserve'),extra:body?.style.getPropertyValue('--thumb-chart-extra')}
 };
}
export async function settledSheetSnapshot(read,nextFrame,{attempts=120}={}){
 let previous,key,last;
 for(let i=0;i<attempts;i++){
  last=await read();const current=JSON.stringify(last);
  // A matching canvas backing geometry alone can be an OLD matching frame.
  // Require the whole currently open sheet/plot/budget geometry to repeat.
  if(last.open&&last.price&&Number.isFinite(last.layout?.viewHeight)&&Math.abs(last.layout.viewHeight-last.layout.canvasHeight)<1&&previous?.identity===last.identity&&current===key)return last;
  previous=last;key=current;await nextFrame();
 }
 throw Error('Sheet geometry did not settle: '+JSON.stringify(last));
}
export function appearanceSettings(page){
 // #mobile-sheet has the SAME accessible name. It is not the dialog opened
 // asynchronously by #chart-settings, even if its close event is still queued.
 return page.getByRole('dialog',{name:'图表设置',exact:true}).and(page.locator('.appearance-dialog[open]'));
}
