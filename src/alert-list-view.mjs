import {ALERT_CONDITIONS} from './price-alerts.mjs';
export function appendAlertRows(rows,listNode,{node,formatPrice,book,actions,renderList,redraw}){
  for(const row of rows){
   const item=node('section','');item.className='alert-row';item.dataset.alertId=row.id;item.dataset.status=row.status;
   const header=node('strong',formatPrice(row.price)),condition=node('select','');condition.setAttribute('aria-label','提醒条件 '+formatPrice(row.price));
   for(const [value,label] of Object.entries(ALERT_CONDITIONS)){const option=node('option',label);option.value=value;condition.append(option);}condition.value=row.condition;
   condition.onchange=()=>{book.setCondition(row.id,condition.value);actions.rebase(row.id);redraw();};
   const created=node('time','创建 '+new Date(row.createdAt).toISOString().replace('T',' ').slice(0,19)+' UTC');created.dateTime=new Date(row.createdAt).toISOString();
   const status=node('span',row.status==='armed'?'等待触发':'已触发 · '+new Date(row.triggeredAt).toISOString().slice(11,19)+' UTC');status.className='alert-status';
   const remove=node('button','删除');remove.type='button';remove.setAttribute('aria-label','删除提醒 '+formatPrice(row.price));remove.onclick=()=>{actions.cancel(row.id);book.remove(row.id);renderList();redraw();};
   const arm=node('button','重新启用');arm.type='button';arm.disabled=row.status==='armed';arm.onclick=()=>{book.rearm(row.id);actions.rebase(row.id);renderList();redraw();};
   item.append(header,condition,created,status,arm,remove);listNode.append(item);
  }
}
