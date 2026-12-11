export const ALERT_CONDITIONS={up:'上穿',down:'下穿',touch:'触及'};
export const inferAlertDirection=(price,current)=>price>current?'up':price<current?'down':'touch';
export function crossesAlert(previous,current,level,condition){
 if(![previous,current,level].every(Number.isFinite))return false;
 if(condition==='up')return previous<level&&current>=level;
 if(condition==='down')return previous>level&&current<=level;
 return condition==='touch'&&(current===level||previous<level&&current>level||previous>level&&current<level);
}
const valid=row=>row&&typeof row.id==='string'&&Number.isFinite(row.price)&&row.price>0&&Object.hasOwn(ALERT_CONDITIONS,row.condition)&&
 ['armed','triggered'].includes(row.status)&&Number.isSafeInteger(row.createdAt)&&Number.isSafeInteger(row.armedAt)&&
 (row.triggeredAt===null||Number.isSafeInteger(row.triggeredAt));
export function createAlertBook(scope,{storage=globalThis.localStorage,now=Date.now}={}){
 const key='lumen.price-alerts.v1:'+scope,previous=new Map();let rows=[],current=null,lastTime=-Infinity;
 try{const data=JSON.parse(storage?.getItem(key)||'null');if(data?.version===1&&Array.isArray(data.alerts))rows=[...new Map(data.alerts.filter(valid).map(row=>[row.id,row])).values()];}catch{}
 const save=()=>{try{storage?.setItem(key,JSON.stringify({version:1,alerts:rows}));}catch{}};
 const baseline=price=>{current=Number.isFinite(price)&&price>0?price:null;lastTime=-Infinity;previous.clear();for(const row of rows)previous.set(row.id,current);};
 function rearm(row){row.status='armed';row.armedAt=now();row.triggeredAt=null;row.triggeredPrice=null;previous.set(row.id,current);save();}
 return {list:()=>rows.map(row=>row.options?{...row,options:structuredClone(row.options)}:{...row}),get current(){return current;},baseline,
  add(price,condition=inferAlertDirection(price,current)){
   if(!Number.isFinite(price)||price<=0||current===null||!Object.hasOwn(ALERT_CONDITIONS,condition))return null;
   const at=now(),id=globalThis.crypto?.randomUUID?.()||at+'-'+Math.random().toString(36).slice(2);
   const row={id,price,condition,createdAt:at,armedAt:at,status:'armed',triggeredAt:null,triggeredPrice:null};rows.push(row);previous.set(id,current);save();return {...row};
  },
  configure(id,options){const row=rows.find(r=>r.id===id);if(!row)return false;row.options=structuredClone(options);save();return true;},
  trigger(id,price,time){const row=rows.find(r=>r.id===id);if(!row||row.status!=='armed')return null;row.status='triggered';row.triggeredAt=time;row.triggeredPrice=price;save();return {...row};},
  setCondition(id,value){const row=rows.find(r=>r.id===id);if(!row||!Object.hasOwn(ALERT_CONDITIONS,value))return false;row.condition=value;if(row.status==='armed')rearm(row);else save();return true;},
  remove(id){rows=rows.filter(r=>r.id!==id);previous.delete(id);save();},
  rearm(id){const row=rows.find(r=>r.id===id);if(row&&current!==null){rearm(row);return true;}return false;},
  observe(event){
   if(event?.source!=='live'||!Number.isFinite(event.price)||event.price<=0||!Number.isSafeInteger(event.time)||event.time<lastTime)return [];
   // Equal-time different trades are valid; receipt/replay deduplication is upstream.
   lastTime=event.time;current=event.price;const fired=[];
   for(const row of rows){
    if(row.status!=='armed'||event.time<row.armedAt||row.options)continue;
    const from=previous.get(row.id);previous.set(row.id,event.price);
    if(from!==null&&from!==undefined&&crossesAlert(from,event.price,row.price,row.condition)){
     row.status='triggered';row.triggeredAt=Number.isSafeInteger(event.receivedAt)?event.receivedAt:event.time;row.triggeredPrice=event.price;fired.push({...row});
    }
   }
   if(fired.length)save();return fired;
  }
 };
}
// Providers update in place; registration itself does not schedule an endless draw loop.
export function createAlertProtection(registry){
 let rects=[],releases=[];
 return {update(next){rects=next.map(r=>({...r}));if(releases.length!==rects.length){releases.forEach(remove=>remove());releases=rects.map((_,i)=>registry.register('alert:'+i,()=>rects[i]));}},destroy(){releases.forEach(remove=>remove());releases=[];rects=[];}};
}
