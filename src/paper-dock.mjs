import {dockWidth} from './paper-math.mjs';
export function mountPaperDock({chart,body,dialog}){
 const win=chart.element.ownerDocument.defaultView;let last='',closed=false;
 function update(){if(closed)return;const width=chart.element.clientWidth,height=chart.element.clientHeight,mobile=width<=768,reserved=dialog.open&&!mobile?dockWidth(width):0,bottom=dialog.open&&mobile&&body.dataset.thumb!=='true'?Math.max(0,Math.floor(Math.min(height*.45,height-330))):0,key=[reserved,bottom,mobile,dialog.open].join(':');if(key===last)return;last=key;
  body.toggleAttribute('data-paper-dock',reserved>0);body.toggleAttribute('data-paper-bottom',bottom>0);dialog.dataset.paperMobile=String(mobile);body.style.setProperty('--paper-dock-width',reserved+'px');body.style.setProperty('--paper-bottom',bottom+'px');
 }
 const observer=new win.ResizeObserver(update);observer.observe(chart.element);dialog.addEventListener('close',update);win.addEventListener('resize',update);
 return {update,destroy(){closed=true;observer.disconnect();win.removeEventListener('resize',update);dialog.removeEventListener('close',update);body.removeAttribute('data-paper-dock');body.removeAttribute('data-paper-bottom');body.style.removeProperty('--paper-dock-width');body.style.removeProperty('--paper-bottom');}};
}
