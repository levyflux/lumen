import test from 'node:test';import assert from 'node:assert/strict';
import {loadBuiltinIndicators,listIndicators,createIndicatorRunner,createIndicatorCollection} from '../src/indicator-registry.mjs';
import {longtailIndicators,volumeProfile,pivotValues,zigzag} from '../src/indicator-longtail.mjs';
await loadBuiltinIndicators();
const input=(rows,time=i=>i*60000)=>({bars:Float64Array.from(rows.flat()),length:rows.length,time,volumeBasis:'base'});
const data=input(Array.from({length:40},(_,i)=>[9+i,11+i,9+i,10+i,2]));
const calc=(id,d=data,params={})=>{const r=createIndicatorRunner(id,params);r.setData(d);return r.get();};
const near=(v,w)=>assert.ok(Math.abs(v-w)<=1e-9*Math.max(1,Math.abs(w)),v+' vs '+w);
// Worked fixtures use a +1 close ramp, H=C+1, L=O=C-1, volume=2.
// Formula references: TradingView support pages linked in docs/indicators.md.
// Algebra: SMA3=48; EMA3=48; TR=2; VM+=3, VM-=1; regression residual=0.
const cases={
 AVWAP:()=>near(calc('AVWAP',data,{anchor:120000}).value.at(-1),30.5),
 ALMA:()=>near(calc('ALMA',data,{period:3,offset:.5,sigma:1}).value.at(-1),48),
 KAMA:()=>near(calc('KAMA',data,{period:3}).value.at(-1),49-1.25*(1-(5/9)**36)),
 VORTEX:()=>{const r=calc('VORTEX',data,{period:3});near(r.plus.at(-1),1.5);near(r.minus.at(-1),.5);},
 ELDER:()=>{const r=calc('ELDER',data,{period:3});near(r.bull.at(-1),2);near(r.bear.at(-1),0);},
 FISHER:()=>{const r=calc('FISHER',data,{period:3});near(r.value[2],.5*Math.log(1.33/.67));near(r.value[3],.5*Math.log(1.5511/.4489)+.25*Math.log(1.33/.67));near(r.signal[3],r.value[2]);},
 LINREG:()=>{const r=calc('LINREG',data,{period:3});for(const a of Object.values(r))near(a.at(-1),49);},
 ZIGZAG:()=>assert.deepEqual(zigzag([100,110,120,108,100,111],10),[100,NaN,120,NaN,100,111]),
 DPO:()=>near(calc('DPO',data,{period:3}).value.at(-1),-1),
 PPO:()=>{const r=calc('PPO',input([[9,11,9,10,2],[10,12,10,11,2],[11,13,11,12,2]]),{fast:1,slow:2,signal:1});near(r.value[2],100*.5/11.5);near(r.signal[2],r.value[2]);},
 TSI:()=>near(calc('TSI',data,{fast:2,slow:3}).value.at(-1),100),
 CMO:()=>near(calc('CMO',data,{period:3}).value.at(-1),100),
 BOP:()=>near(calc('BOP').value.at(-1),.5),
 EMV:()=>near(calc('EMV',data,{period:3}).value.at(-1),1e8),
 FORCE:()=>near(calc('FORCE',data,{period:3}).value.at(-1),2),
 CHAIKIN:()=>near(calc('CHAIKIN',data,{fast:2,slow:3}).value.at(-1),0),
 CHOP:()=>near(calc('CHOP',data,{period:3}).value.at(-1),100*Math.log10(6/4)/Math.log10(3)),
 RVI:()=>{const r=calc('RVI',data,{period:3});near(r.value.at(-1),.5);near(r.signal.at(-1),.5);},
 VPVR:()=>{const p=volumeProfile([[0,1,2],[1,2,6],[2,3,2]],0,3,6,.7);near(p.total,10);near(p.poc,1.25);near(p.val,.5);near(p.vah,2);assert.equal(calc('VPVR').value.samples.length,40);}
};
for(const [id,check]of Object.entries(cases))test(id+' independent reference fixture',check);
// Explicit first-defined positions for the default parameters on a 40-bar ramp.
const warm={VPVR:0,AVWAP:0,ZIGZAG:0,VORTEX:14,ELDER:12,FISHER:8,ALMA:8,KAMA:10,LINREG:19,DPO:19,PPO:25,TSI:37,CMO:14,BOP:0,EMV:14,FORCE:13,CHAIKIN:9,CHOP:13,RVI:12};
for(const d of longtailIndicators())test(d.id+' warm-up + incremental replacements/appends equal full recompute',()=>{
 const result=calc(d.id);assert.equal(result[d.outputs[0].key].findIndex(Number.isFinite),warm[d.id]);
 const r=createIndicatorRunner(d.id);let prefix={...data,length:25};r.setData(prefix);r.get();for(let n=26;n<=40;n++){prefix={...data,length:n};r.setData(prefix,n-1);assert.deepEqual(r.get(),calc(d.id,prefix));const bars=new Float64Array(data.bars);bars[(n-1)*5+3]-=.2;const replaced={...prefix,bars};r.setData(replaced,n-1);assert.deepEqual(r.get(),calc(d.id,replaced));r.setData(prefix,n-1);assert.deepEqual(r.get(),calc(d.id,prefix));}
});
test('PIVOT traditional/fibonacci/camarilla and UTC Monday boundaries use previous completed period',()=>{
 assert.deepEqual(pivotValues(12,8,10),[10,12,8,14,6,16,4,18,2,20,0]);assert.deepEqual(pivotValues(12,8,10,1),[10,11.528,8.472,12.472,7.5280000000000005,14,6,NaN,NaN,NaN,NaN]);const c=pivotValues(12,8,10,2);near(c[1],10+4*1.1/12);near(c[6],10-4*1.1/4);
 const rows=[[10,12,8,10,2],[11,13,9,12,2],[14,15,13,14,2]],d=input(rows,i=>Date.UTC(2026,10,30)+[0,3,7][i]*86400000);const out=calc('PIVOT',d,{weekly:true});assert.ok(Number.isNaN(out.pivot[1]));near(out.pivot[2],(13+8+12)/3);
});
test('VPVR conserves volume, visible subset changes profile, flat bars/zero-volume/empty safe',()=>{const samples=[[1,3,4],[8,10,8]];near(volumeProfile(samples,0,2).total,12);near(volumeProfile(samples,0,1).total,4);near(volumeProfile([[5,5,3]],0,1).total,3);assert.equal(volumeProfile([],0,0),null);near(volumeProfile([[5,5,0]],0,1).total,0);});
test('100 algorithms, original builtins retained; new queue/persistence restoration',async()=>{assert.equal(listIndicators().length,100);assert.equal(new Set(listIndicators().map(d=>d.id)).size,100);const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};const c=createIndicatorCollection({storage,scope:'longtail'});const k=c.add('AVWAP',{anchor:60000});await c.ready();c.update(k,{anchor:120000});const d=createIndicatorCollection({storage,scope:'longtail'});await d.ready();assert.equal(d.list()[0].params.anchor,120000);c.destroy();d.destroy();});
