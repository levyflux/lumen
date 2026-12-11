import {isPosition,positionSize} from './drawing-model.mjs';
import {formatVolume} from './volume-format.mjs';

// The drawing tool module already loads on selection. Install the selection
// controls before making the toolbar available to the pointer or keyboard.
export function mountDrawingSelection({root,book,getSelected,formatPrice,deleteSelection,createAlert,redraw}){
  const $=id=>root.getElementById(id);
  if(typeof __SELECTION_HTML__!=='undefined'){
    if(!$('position-settings').firstElementChild)$('position-settings').innerHTML=__POSITION_HTML__;
    if(!$('drawing-selection').firstElementChild)$('drawing-selection').innerHTML=__SELECTION_HTML__;
  }
  $('drawing-alert').onclick=()=>{const row=book.rows[getSelected()];if(row?.[0]==='水平线')createAlert(row[1][1]);};
  function writePositionSize(row){
    const p=row?.[3],math=row&&isPosition(row[0])?positionSize(row[0]==='多头仓位'?'long':'short',row[1][1],p.tp,p.sl,p.account,p.risk):null;
    $('position-size').textContent=math?formatVolume(math.quantity)+' ETH · '+math.notional.toLocaleString('en-US',{maximumFractionDigits:2})+' USDC · R:R '+math.rr.toFixed(2)+'\nTP '+formatPrice(p.tp)+' · '+(math.reward/row[1][1]*100).toFixed(2)+'% · '+math.reward.toFixed(2)+' 点\nSL '+formatPrice(p.sl)+' · '+(math.loss/row[1][1]*100).toFixed(2)+'% · '+math.loss.toFixed(2)+' 点':'—';
  }
  for(const id of ['drawing-color','drawing-style'])$(id).onchange=()=>{
    const row=book.rows[getSelected()];if(!row)return;
    const next=structuredClone(row);next[4]={...next[4],color:$('drawing-color').value,style:$('drawing-style').value};book.edit(getSelected(),next);
    $('drawing-color').style.borderLeft='8px solid var(--'+next[4].color+')';redraw();
  };
  $('drawing-settings').onclick=()=>$('position-settings').hidden=!$('position-settings').hidden;
  $('position-close').onclick=()=>$('position-settings').hidden=true;
  for(const id of ['position-account','position-risk'])$(id).oninput=()=>{
    const row=book.rows[getSelected()];if(!row||!isPosition(row[0]))return;
    const next=structuredClone(row);next[3].account=Number($('position-account').value);next[3].risk=Number($('position-risk').value);
    const valid=book.edit(getSelected(),next);$('position-error').textContent=valid?'':'请输入正数账户金额及 0–100% 之间的风险比例';
    if(valid){writePositionSize(next);redraw();}
  };
  $('delete-drawing').onclick=deleteSelection;
  return function present(row){
    $('drawing-kind').textContent=row?.[0]||'';
    $('position-error').textContent='';
    $('drawing-settings').hidden=!row||!isPosition(row[0]);
    $('drawing-alert').hidden=row?.[0]!=='水平线';
    $('drawing-color').value=row?.[4]?.color||'accent';$('drawing-style').value=row?.[4]?.style||'solid';
    $('drawing-color').style.borderLeft='8px solid var(--'+$('drawing-color').value+')';
    if(row&&isPosition(row[0])){$('position-account').value=row[3].account;$('position-risk').value=row[3].risk;writePositionSize(row);}
  };
}
