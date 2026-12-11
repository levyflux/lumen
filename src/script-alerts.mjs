// Script signals consume explicit live-bar authorizations, never a recompute alone.
// Reconnect/history replacement resets the baseline; durable fired-bar watermarks
// survive reload/re-arm so an old bar cannot replay a notification.
export const SCRIPT_ALERT_MODES=['once_per_bar_close','once_per_bar','once'];
export function createScriptAlerts({saved=[],now=Date.now,changed=()=>{},notify=()=>{}}={}){
 const rows=new Map(),states=new Map();let baseline=null,lastLive=-Infinity,snapshot;const live=new Set();
 const timestamp=v=>Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000;
 for(const row of Array.isArray(saved)?saved:[])if(row&&Number.isInteger(row.condition)&&row.condition>=0&&row.condition<16&&SCRIPT_ALERT_MODES.includes(row.mode)&&typeof row.enabled==='boolean')rows.set(row.condition,{condition:row.condition,enabled:row.enabled,mode:row.mode,status:row.status==='triggered'?'triggered':'armed',createdAt:timestamp(row.createdAt)?row.createdAt:now(),triggeredAt:timestamp(row.triggeredAt)?row.triggeredAt:null,firedBar:timestamp(row.firedBar)?row.firedBar:null});
 const list=()=>[...rows.values()].map(r=>({...r}));
 return {list,
  configure(condition,{enabled=true,mode='once_per_bar_close'}={}){if(!Number.isInteger(condition)||condition<0||condition>=16||typeof enabled!=='boolean'||!SCRIPT_ALERT_MODES.includes(mode))throw TypeError('Invalid script alert condition/mode');const old=rows.get(condition);rows.set(condition,{condition,enabled,mode,status:'armed',createdAt:old?.createdAt??now(),triggeredAt:null,firedBar:old?.firedBar??null});if(snapshot){const {data,result}=snapshot,i=mode==='once_per_bar'?data.length-1:data.length-2;if(i>=0)states.set(condition,{time:data.times[i],value:!!result.conditions[condition]?.[i]});}changed();return list().find(r=>r.condition===condition);},
  reset(){baseline=null;snapshot=null;lastLive=-Infinity;live.clear();states.clear();},
  observe(event){if(event?.source!=='live'||!Number.isSafeInteger(event.time)||event.time<lastLive)return;lastLive=event.time;live.add(event.time);if(live.size>32)live.delete(live.values().next().value);},
  evaluate(data,result){const n=data.length;if(!n)return [];const latest=data.times[n-1],fired=[];
   for(const row of rows.values()){
    const def=result.alertDefs?.[row.condition];if(!def)continue;
    const close=row.mode!=='once_per_bar',last=close?n-2:n-1;let prior=states.get(row.condition);
    if(last<0)continue;
    if(baseline===null||!prior){states.set(row.condition,{time:data.times[last],value:!!result.conditions[row.condition]?.[last]});continue;}
    // A coalesced Worker result may include several newly closed live bars.
    // Only bars confirmed by an explicitly observed live successor are eligible.
    for(let i=0;i<=last;i++){
     const time=data.times[i];if(time<prior.time||close&&time===prior.time)continue;
     const value=!!result.conditions[row.condition]?.[i],authorized=live.has(data.times[close?i+1:i]);
     if(authorized&&row.enabled&&row.status==='armed'&&value&&(!prior.value||def.direct&&time>prior.time)&&(row.firedBar===null||time>row.firedBar)){
      row.firedBar=time;row.triggeredAt=now();if(row.mode==='once')row.status='triggered';fired.push({...row,title:def.title,message:def.message});
     }
     prior={time,value};states.set(row.condition,prior);
    }
   }
   snapshot={data,result};baseline=latest;for(const t of live)if(t<latest)live.delete(t);
   if(fired.length){changed();for(const row of fired)notify(row);}return fired;
  }
 };
}
