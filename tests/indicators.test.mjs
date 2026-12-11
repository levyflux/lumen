import test from 'node:test';
import assert from 'node:assert/strict';
import {registerIndicator,unregisterIndicator,listIndicators,createIndicatorRunner,createIndicatorCollection} from '../src/indicator-registry.mjs';
import {registerIndicator as sdkRegister} from '../lib/sdk.mjs';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function fixture(length=80){const bars=Float64Array.from(Array.from({length},(_,i)=>[100+i,101+i,99+i,100+i,2]).flat());return {bars,length,time:i=>Date.UTC(2026,11,3)+i*60000,volumeBasis:'base'};}
function calculate(id,input=fixture(),params={}){const r=createIndicatorRunner(id,params);r.setData(input);return r.get();}
const defaults={id:'test-channel',name:'Test',pane:'overlay',inputs:[],outputs:[{key:'v',label:'V',color:'accent',style:'line'}],compute:ctx=>({v:Array.from({length:ctx.length},(_,i)=>ctx.close(i))})};
test('public built-ins preserve hand-computed linear fixture values and warmups',()=>{
 assert.equal(sdkRegister,registerIndicator);
 const expected={SMA:{value:169.5},EMA:{value:169.5},RSI:{value:100},MACD:{macd:7,signal:7,histogram:0},ATR:{value:2},OBV:{value:158},VOL:{volume:2,average:2},STOCH:{k:100*14/15,d:100*14/15}};
 for(const [id,values] of Object.entries(expected))for(const [key,value] of Object.entries(values))approx(calculate(id)[key].at(-1),value);
 const boll=calculate('BOLL');const deviation=2*Math.sqrt(33.25);approx(boll.middle.at(-1),169.5);approx(boll.upper.at(-1),169.5+deviation);approx(boll.lower.at(-1),169.5-deviation);
 assert.equal(calculate('SMA').value.findIndex(Number.isFinite),19);assert.equal(calculate('RSI').value.findIndex(Number.isFinite),14);
 assert.equal(calculate('EMA').value.findIndex(Number.isFinite),19);assert.equal(calculate('MACD').signal.findIndex(Number.isFinite),33);
});
test('parameterized SMA/EMA/Bollinger/RSI/MACD/Volume use declared periods and sources',()=>{
 const input=fixture(8);assert.equal(calculate('SMA',input,{period:3,source:'high'}).value.at(-1),107);
 assert.equal(calculate('EMA',input,{period:3}).value.at(-1),106);
 approx(calculate('BOLL',input,{period:3,deviation:1}).upper.at(-1),106+Math.sqrt(2/3));
 assert.equal(calculate('RSI',input,{period:3}).value.at(-1),100);
 const macd=calculate('MACD',input,{fast:2,slow:3,signal:2});approx(macd.macd.at(-1),.5);approx(macd.signal.at(-1),.5);
 assert.equal(calculate('VOL',input,{period:3}).average.at(-1),2);
});
test('VWAP uses UTC daily sessions and base-volume weights (including quote-volume input)',()=>{
 const input={bars:Float64Array.from([2,2,2,2,4,4,4,4,4,4,8,8,8,8,0,10,10,10,10,5]),length:4,time:i=>Date.UTC(2026,11,3)+(i-2)*60000};
 assert.deepEqual(Array.from(calculate('VWAP',input).value),[2,3,NaN,10]);
 approx(calculate('VWAP',{...input,volumeBasis:'quote'}).value[1],8/3);
});
test('every built-in incremental replacement/append/batch catch-up equals a full recompute',()=>{
 for(const def of listIndicators()){
  const input=fixture(),runner=createIndicatorRunner(def.id);input.bars=Float64Array.from([...input.bars,0,0,0,0,0,0,0,0,0,0]);runner.setData(input);runner.get();
  for(const shift of [3,-2]){const i=input.length-1;input.bars.set([180+shift,182+shift,178+shift,181+shift,4],i*5);runner.setData(input,i);assert.deepEqual(runner.get(),calculate(def.id,input),def.id+' replacement');}
  const from=input.length-1;input.bars.set([182,185,180,184,6],input.length*5);input.length++;input.bars.set([184,188,183,186,8],input.length*5);input.length++;
  runner.setData(input,from);assert.deepEqual(runner.get(),calculate(def.id,input),def.id+' append');
 }
});
test('definition, parameter and output failures identify the indicator and field',()=>{
 for(const [field,value] of [['name',''],['category',1],['pane','other'],['compute',null],['precision',13],['range',{min:2,max:1}],['levels',[{value:NaN,label:'bad'}]],['outputs',[]]])assert.throws(()=>registerIndicator({...defaults,[field]:value}),new RegExp('Indicator test-channel: '+field));
 assert.throws(()=>createIndicatorRunner('SMA',{period:0}),/SMA: inputs.period/);
 assert.throws(()=>createIndicatorRunner('SMA',{period:2.5}),/SMA: inputs.period.*step/);
 assert.throws(()=>createIndicatorRunner('SMA',{source:'x'}),/SMA: inputs.source/);
 assert.throws(()=>createIndicatorRunner('SMA',{period:null}),/SMA: inputs.period/);
 assert.throws(()=>createIndicatorRunner('SMA',{typo:3}),/SMA: params.typo/);
 registerIndicator({...defaults,compute:()=>({v:[Infinity]})});
 try{assert.throws(()=>registerIndicator(defaults),/test-channel: id.*already/);assert.throws(()=>calculate('test-channel',fixture(1)),/test-channel: outputs.v\[0\]/);}finally{unregisterIndicator('test-channel');}
 registerIndicator({...defaults,compute:()=>({v:[]})});try{assert.throws(()=>calculate('test-channel'),/test-channel: outputs.v.*length/);}finally{unregisterIndicator('test-channel');}
});
test('custom scalar last-bar update uses column accessors and matches full recompute',()=>{
 let updates=0;registerIndicator({...defaults,update:(ctx,i)=>{updates++;return {v:ctx.close(i)};}});
 try{const input=fixture(3),r=createIndicatorRunner('test-channel');input.bars=Float64Array.from([...input.bars,103,104,102,103,2]);r.setData(input);r.get();input.length++;r.setData(input,3);assert.deepEqual(r.get(),calculate('test-channel',input));assert.equal(updates,1);}finally{unregisterIndicator('test-channel');}
});
test('per-symbol persistence round-trip, editing/removal and late custom registration',()=>{
 const records=new Map(),storage={getItem:k=>records.get(k)||null,setItem:(k,v)=>records.set(k,v)};
 const a=createIndicatorCollection({scope:'spot',storage}),b=createIndicatorCollection({scope:'perp',storage});
 const key=a.add('SMA',{period:3});a.add('BOLL');a.update(key,{period:5});assert.throws(()=>a.update(key,null),/SMA: params/);assert.equal(b.list().length,0);a.destroy();
 const restored=createIndicatorCollection({scope:'spot',storage});assert.equal(restored.list()[0].params.period,5);assert.equal(restored.remove(key),true);assert.equal(restored.remove(key),false);
 restored.open('other');assert.equal(restored.list().length,0);restored.open('spot');assert.equal(restored.list()[0].id,'BOLL');
 registerIndicator(defaults);const custom=restored.add(defaults.id);unregisterIndicator(defaults.id);assert.equal(restored.list().length,1);registerIndicator(defaults);assert.equal(restored.list().at(-1).key,custom);unregisterIndicator(defaults.id);restored.destroy();b.destroy();
});

test('color/boolean inputs validate, definitions are immutable, and storage failures stay local',()=>{
 const def={...defaults,id:'test-inputs',inputs:[{key:'ink',label:'Color',type:'color',default:'#123456'},{key:'on',label:'Enabled',type:'boolean',default:true}],outputs:[{key:'v',label:'V',color:'ink',style:'area'}]};
 registerIndicator(def);
 try{assert.throws(()=>createIndicatorRunner(def.id,{on:1}),/test-inputs: inputs.on/);assert.throws(()=>createIndicatorRunner(def.id,{ink:'url\(x\)'}),/test-inputs: inputs.ink/);assert.throws(()=>createIndicatorRunner(def.id,{ink:'#12345'}),/test-inputs: inputs.ink/);def.outputs[0].color='down';assert.equal(listIndicators().find(d=>d.id===def.id).outputs[0].color,'ink');}finally{unregisterIndicator(def.id);}
 const broken={getItem(){throw Error('blocked');},setItem(){throw Error('full');}},c=createIndicatorCollection({storage:broken});assert.ok(c.add('SMA'));assert.equal(c.list().length,1);c.destroy();
 for(const data of [{version:2,rows:[{key:'x',id:'SMA',params:{}}]},{version:1,rows:[null,{key:'bad',id:'SMA',params:{period:-1}}]}]){const store={getItem:()=>JSON.stringify(data),setItem(){}},c=createIndicatorCollection({storage:store});assert.deepEqual(c.list(),[]);c.destroy();}
});

test('full resets do not reuse last-bar state or the previous timestamp accessor',()=>{
 const runner=createIndicatorRunner('VWAP'),a=fixture(2);runner.setData(a);runner.get();
 const b={bars:Float64Array.from([2,2,2,2,1,4,4,4,4,1]),length:2,time:i=>Date.UTC(2026,11,4)+(i-1)*60000,volumeBasis:'base'};runner.setData(b);assert.deepEqual(runner.get(),calculate('VWAP',b));assert.equal(runner.get().value[1],4);
});

test('SDK and bundled direct entry share custom registrations without reinstalling removed built-ins',async()=>{
 const sma=listIndicators().find(d=>d.id==='SMA');unregisterIndicator('SMA');
 try{
  const direct=await import('../dist/direct.mjs');assert.equal(direct.listIndicators().some(d=>d.id==='SMA'),false);
  direct.registerIndicator(defaults);assert.ok(listIndicators().some(d=>d.id===defaults.id));assert.equal(unregisterIndicator(defaults.id),true);
 }finally{if(!listIndicators().some(d=>d.id==='SMA'))registerIndicator(sma);unregisterIndicator(defaults.id);}
});

test('normalized public instance snapshots are detached and keep defaults without double normalization',()=>{
 const c=createIndicatorCollection();const key=c.add('SMA',{period:5});const a=c.list();assert.equal(a[0].params.source,'close');a[0].params.period=99;a[0].key='mutated';a.length=0;assert.equal(c.list()[0].params.period,5);assert.equal(c.list()[0].key,key);c.update(key,{period:8});assert.equal(c.list()[0].params.period,8);c.destroy();
});
