import {checkedCandle,checkedTrades} from './data-validation.mjs';
import {checkedFlowTrade,flowTradeKey} from './wallet-flow.mjs';
import {validateMetrics} from '../lib/market-metrics.mjs';
export function replayPrefix(source,index){const rows=source.rows.slice(0,index+1),until=rows.at(-1).time+source.intervalMs;return {...source,rows,until,trades:(source.trades||[]).filter(t=>t.time<until),flow:(source.flow||[]).filter(t=>t.time<until),metrics:Object.fromEntries(Object.entries(source.metrics||{}).map(([key,value])=>[key,{...value,points:value.points.filter(p=>p.time<until)}]))};}
export function createReplaySession({snapshot,publish,restore,emit=()=>{},setTimer=setInterval,clearTimer=clearInterval}){
 let source,buffered,index=-1,playing=false,speed=1,timer,closed=false;
 const state=()=>({active:!!source,playing,speed,index,time:source?.rows[index]?.time??null,visible:source?index+1:0,total:source?.rows.length||0});
 const notify=action=>{const detail={action,...state()};emit(detail);return detail;};
 function pause(){if(timer!==undefined)clearTimer(timer);timer=undefined;playing=false;return notify('pause');}
 function show(){publish(replayPrefix(source,index));return notify('cursor');}
 function start(time){if(closed)throw Error('Replay is destroyed');if(!Number.isSafeInteger(time)||time<0)throw TypeError('Replay time must be UTC milliseconds');const next=source||structuredClone(snapshot());if(!next.rows?.length)throw RangeError('Replay requires loaded history');if(time<next.rows[0].time)throw RangeError('Replay time precedes loaded history');pause();if(!source)buffered=structuredClone(next);source=next;let lo=0,hi=source.rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(source.rows[mid].time<=time)lo=mid+1;else hi=mid;}index=Math.max(0,lo-1);return show();}
 function step(){if(!source)throw Error('Start replay first');index=Math.min(index+1,source.rows.length-1);if(index===source.rows.length-1)pause();return show();}
 function play(value=1){if(!Number.isFinite(value)||value<.1||value>10)throw RangeError('Replay speed must be 0.1–10 bars/s');if(!source)throw Error('Start replay first');pause();speed=value;playing=true;timer=setTimer(()=>{if(!closed&&source)step();},1000/value);return notify('play');}
 function stop(){if(!source)return state();pause();const saved=buffered;source=buffered=undefined;index=-1;restore(saved);return notify('stop');}
 function ingest(name,args){if(!source)return false;const value=args[0],target=buffered;switch(name){
  case 'update':{const row=checkedCandle(value),last=target.rows.at(-1);if(last&&row.time<last.time)throw RangeError('Use setData for history corrections');if(last?.time===row.time)target.rows[target.rows.length-1]=row;else target.rows.push(row);break;}
  case 'setData':{target.rows=value.map(checkedCandle);target.label=args[1]??target.label;Object.assign(target,args[2]);break;}
  case 'setTrades':target.trades=checkedTrades(value);break;
  case 'setMetrics':target.metrics=validateMetrics(value);break;
  case 'replaceTrades':target.flow=value.map(checkedFlowTrade);break;
  case 'addTrades':{const map=new Map(target.flow.map(t=>[flowTradeKey(t),t]));for(const t of value.map(checkedFlowTrade))map.set(flowTradeKey(t),t);target.flow=[...map.values()];break;}
  case 'clearFlow':target.flow=[];break;
  case 'pushAlertTick':if(value?.source==='live'&&Number.isFinite(value.price)&&value.price>0)target.baseline=value.price;break;
  case 'baseline':if(Number.isFinite(value)&&value>0)target.baseline=value;break; // Replay is historical; buffered ticks never fire alerts later.
  default:return false;
 }return true;}
 return {start,step,play,pause,stop,ingest,state,get active(){return !!source;},destroy(){pause();closed=true;source=buffered=undefined;index=-1;}};
}
