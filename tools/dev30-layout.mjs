import assert from 'node:assert/strict';
// This reader is serialized by Playwright; keep it independent of module scope.
export function tableDockGeometry(){
 const root=chart.element.shadowRoot,canvas=root.querySelector('#plot'),toolbar=root.querySelector('.topbar'),body=root.querySelector('.lumen-workspace'),rect=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,width:r.width};},p=rect(canvas),v=canvas.lumenView;
 return {width:innerWidth,plot:p,toolbar:rect(toolbar),priceHeight:v.bottom-v.top,reserve:parseFloat(getComputedStyle(body).getPropertyValue('--thumb-reserve'))||0,docks:[...root.querySelectorAll('.script-table-dock')].filter(n=>!n.hidden).map(rect),dialogs:[...root.querySelectorAll('dialog[open]')].map(n=>n.getAttribute('aria-label'))};
}
export function assertClosedTableDock(g,baseline){
 const detail=JSON.stringify(g);assert.equal(g.dialogs.length,0,'all sheets closed: '+detail);assert.equal(g.reserve,0,'closed sheet releases reserve: '+detail);
 assert.ok(g.plot.top>=g.toolbar.bottom-2&&g.plot.top<=g.toolbar.bottom+60,'compact dock does not push chart down: '+detail);
 assert.ok(g.plot.height>=280&&g.priceHeight>=280,'main price chart keeps280px: '+detail);
 for(const d of g.docks)assert.ok(d.height>=44&&d.height<=48,'dock is one compact row: '+detail);
 if(baseline){assert.ok(Math.abs(g.plot.top-baseline.plot.top)<=2,'sheet close restores chart top: '+detail);assert.ok(Math.abs(g.plot.height-baseline.plot.height)<=2,'sheet close restores chart height: '+detail);}
}
