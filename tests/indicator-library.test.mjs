import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {loadBuiltinIndicators,listIndicators,createIndicatorRunner,createIndicatorCollection} from '../src/indicator-registry.mjs';
import {reference} from './fixtures/indicator-reference.mjs';
await loadBuiltinIndicators();
const near=(a,b,msg)=>assert.ok(Number.isNaN(b)?Number.isNaN(a):Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),msg+': '+a+' vs '+b);
function input(rows,day=false){return {bars:Float64Array.from(rows.flat()),length:rows.length,time:i=>Date.UTC(2026,11,3)+i*(day?86400000:60000),volumeBasis:'base'};}
function calc(id,data,params={}){const r=createIndicatorRunner(id,params);r.setData(data);return r.get();}
const linear=input(Array.from({length:200},(_,i)=>[100+i,101+i,99+i,100+i,2]));
for(const [id,expected]of Object.entries(reference))test(id+' reference values and every output warm-up',()=>{
 const data=id==='PIVOT'?{...linear,time:i=>Date.UTC(2026,11,3)+i*86400000}:linear,result=calc(id,data);
 assert.deepEqual(Object.keys(result),Object.keys(expected));
 for(const [key,[first,last]]of Object.entries(expected)){
  assert.equal(result[key].findIndex(Number.isFinite),first,id+'.'+key+' first defined');near(result[key].at(-1),last,id+'.'+key);
  assert.ok(result[key].slice(0,first).every(Number.isNaN));
  const short=calc(id,{...data,length:first});assert.ok(short[key].every(Number.isNaN),id+'.'+key+' short history');
 }
});
function randomRows(n){let seed=0x73ead41,previous=100;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);return Array.from({length:n},()=>{const open=previous,close=previous=Math.max(1,open+(rnd()-.48)*8);return [open,Math.max(open,close)+rnd()*4,Math.min(open,close)-rnd()*.8,close,rnd()*30];});}
const random=randomRows(180);
for(const id of Object.keys(reference))test(id+' random incremental replacements, appends, catch-up and reset equal full',()=>{
 let data=input(random.slice(0,75)),r=createIndicatorRunner(id);r.setData(data);r.get();
 function compare(from){r.setData(data,from);assert.deepEqual(r.get(),calc(id,data),id+' prefix '+data.length+' from '+from);}
 for(let j=75;j<110;j++){
  // New buffers, not just in-place mutation: live hosts may grow the store.
  const rows=random.slice(0,j),last=rows.at(-1);rows[j-1]=[last[0],last[1]+2,last[2]-.2,last[3]+.1,last[4]+1];data=input(rows);compare(j-1);
  data=input(random.slice(0,j));compare(j-1);data=input(random.slice(0,j+1));compare(j-1);
 }
 data=input(random.slice(0,165));compare(109);data=input(random.slice(0,40));compare(0);
 // Pivots also cross UTC boundaries and receive repeated last-day updates.
 if(id==='PIVOT'){data=input(random.slice(0,70),true);compare(0);data=input(random.slice(0,71),true);compare(69);}
});
test('library keeps all 36 original ids within the 100 distinct registered algorithms',()=>{assert.equal(Object.keys(reference).length,36);assert.equal(listIndicators().length,100);assert.ok(Object.keys(reference).every(id=>listIndicators().some(d=>d.id===id)));});
test('extended lazy queue returns key synchronously, edits/removes before load, persists and validates after load',()=>{
 const program=`import assert from 'node:assert/strict';import {listIndicators,createIndicatorCollection} from './src/indicator-registry.mjs';
 assert.equal(listIndicators().length,10);const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};let changes=0;const c=createIndicatorCollection({scope:'q',storage,onChange(){changes++;}});
 const gone=c.add('SAR');c.remove(gone);const key=c.add('WMA',{period:5});assert.equal(typeof key,'string');c.update(key,{period:3});assert.equal(c.list().length,0);assert.equal(listIndicators().length,10);
 await c.ready();assert.equal(c.list().length,1);assert.equal(c.list()[0].params.period,3);assert.equal(listIndicators().length,100);assert.ok(changes>0);c.destroy();const d=createIndicatorCollection({scope:'q',storage});await d.ready();assert.equal(d.list()[0].id,'WMA');assert.equal(d.list()[0].params.source,'close');d.destroy();`;
 execFileSync(process.execPath,['--input-type=module','-e',program],{cwd:new URL('../',import.meta.url)});
 const invalid=`import assert from 'node:assert/strict';import {createIndicatorCollection} from './src/indicator-registry.mjs';const c=createIndicatorCollection();const k=c.add('HMA',{period:0});await assert.rejects(c.ready(),/Indicator HMA: inputs.period/);assert.equal(c.list().length,0);c.remove(k);await c.ready();c.destroy();`;
 execFileSync(process.execPath,['--input-type=module','-e',invalid],{cwd:new URL('../',import.meta.url)});
});

test('saved extended instances auto-load on a new realm; disposal and unregister do not resurrect selections',()=>{
 const script=`import assert from 'node:assert/strict';import {listIndicators,loadBuiltinIndicators,createIndicatorCollection,unregisterIndicator} from './src/indicator-registry.mjs';
 const storage={getItem:()=>JSON.stringify({version:1,rows:[{key:'persisted',id:'MFI',params:{period:5}}]}),setItem(){}};const c=createIndicatorCollection({storage});assert.equal(listIndicators().length,10);await c.ready();assert.deepEqual(c.list(),[{key:'persisted',id:'MFI',params:{period:5}}]);unregisterIndicator('MFI');await loadBuiltinIndicators();await c.ready();assert.equal(c.list().length,0);c.destroy();`;
 execFileSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('../',import.meta.url)});
 const dispose=`import assert from 'node:assert/strict';import {createIndicatorCollection,loadBuiltinIndicators} from './src/indicator-registry.mjs';let count=0;const c=createIndicatorCollection({onChange(){count++;}});c.add('SAR');c.destroy();const before=count;await loadBuiltinIndicators();assert.equal(count,before);`;
 execFileSync(process.execPath,['--input-type=module','-e',dispose],{cwd:new URL('../',import.meta.url)});
});
test('SAR worked recurrence, acceleration cap, and reversal use previous extremes',()=>{
 const out=calc('SAR',linear).value;[NaN,99,99,99.16,99.4504,99.894368].forEach((v,i)=>near(out[i],v,'SAR row '+i));
 // At row 3 a gap below projected rising SAR flips to previous EP=103.
 const gap=input([[100,101,99,100,1],[101,102,100,101,1],[102,103,101,102,1],[90,92,88,90,1],[89,91,87,89,1]]);
 near(calc('SAR',gap).value[3],103,'SAR gap reversal');near(calc('SAR',gap).value[4],103,'SAR prior-high clamp');
});
test('Wilder RSI uses the published worksheet seed and subsequent recursive average',()=>{
 // StockCharts RSI worksheet: 14 initial changes, gains=3.34, losses=1.40.
 // https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi
 const close=[44.34,44.09,44.15,43.61,44.33,44.83,45.10,45.42,45.84,46.08,45.89,46.03,45.61,46.28,46.28,46.00];
 const result=calc('RSI',input(close.map(c=>[c,c,c,c,1]))).value;near(result[14],70.46413502109705,'RSI seed');near(result[15],66.24961855355505,'RSI next');
});
test('HV uses log returns, sample variance and explicit annualization; HMA rounding is documented',()=>{
 const d=input([[100,100,100,100,1],[110,110,110,110,1],[99,99,99,99,1]]),a=Math.log(1.1),b=Math.log(.9),expected=100*Math.abs(a-b)*Math.sqrt(252/2);
 near(calc('HV',d,{period:2}).value[2],expected,'HV two returns');assert.equal(calc('HV',d,{period:2}).value.findIndex(Number.isFinite),2);
 near(calc('HMA',linear,{period:9}).value.at(-1),299,'HMA integer half / integer sqrt');near(calc('HMA',linear,{period:15}).value.at(-1),299,'HMA sqrt floors 3.87 to 3');
});
test('UTC daily pivots hold prior observed day HLC, do not use current close or fabricate skipped days',()=>{
 const d=input([[2,4,1,3,1],[3,6,2,5,1],[7,8,6,7,1],[8,10,7,9,1]]);d.time=i=>Date.UTC(2026,11,3)+(i<2?0:3*86400000)+i*60000;
 const r=calc('PIVOT',d);assert.deepEqual(Object.fromEntries(Object.entries(r).map(([k,a])=>[k,a[2]])),{pivot:4,r1:7,s1:2,r2:9,s2:-1,r3:12,s3:-3,r4:15,s4:-5,r5:18,s5:-7});assert.ok(Object.values(r).every(a=>a[2]===a[3]));
});
test('flat/zero-volume data stay neutral or unavailable; quote amounts convert to base weights',()=>{
 const small=input(Array.from({length:100},()=>[.1,.1,.1,.1,1]));near(calc('CCI',small).value.at(-1),0,'flat sub-dollar CCI');near(calc('BBMETRICS',small).percentB.at(-1),.5,'flat sub-dollar %B');near(calc('BBMETRICS',small).bandwidth.at(-1),0,'flat sub-dollar bandwidth');
 const flat=input(Array.from({length:100},()=>[100,100,100,100,0]));
 for(const id of Object.keys(reference))for(const values of Object.values(calc(id,flat)))assert.ok(values.every(v=>Number.isFinite(v)||Number.isNaN(v)),id+' finite or NaN');
 for(const id of ['VWMA','CMF'])assert.ok(calc(id,flat).value.every(Number.isNaN),id+' zero denominator');
 assert.ok(calc('UO',flat).value.every(Number.isNaN),'UO zero true-range ratios are undefined');
 for(const id of ['STOCHRSI','MFI'])near(Object.values(calc(id,flat))[0].at(-1),50,id+' neutral');
 const rows=input([[2,2,2,2,0],[4,4,4,4,3],[2,2,2,2,3]]);while(rows.length<16){const b=[...rows.bars,2,2,2,2,0];rows.bars=Float64Array.from(b);rows.length++;}
 near(calc('MFI',rows).value[14],200/3,'base MFI');near(calc('MFI',{...rows,volumeBasis:'quote'}).value[14],50,'quote MFI');
 const weights=input([[2,2,2,2,4],[4,4,4,4,4]]);near(calc('VWMA',weights,{period:2}).value[1],3,'base VWMA');near(calc('VWMA',{...weights,volumeBasis:'quote'},{period:2}).value[1],8/3,'quote VWMA');
});
test('future input cannot affect any defined prefix; Ichimoku arrays have no fabricated future slots',()=>{
 for(const id of Object.keys(reference)){
  const prefix=calc(id,input(random.slice(0,80))),full=calc(id,input(random));for(const key of Object.keys(prefix))assert.deepEqual(prefix[key],full[key].slice(0,80),id+'.'+key+' no lookahead');
 }
 assert.ok(Object.values(calc('ICHIMOKU',linear)).every(a=>a.length===200));
});
test('build keeps extended math outside core and retains single-file standalone',async()=>{
 const code=await readFile(new URL('../dist/direct.mjs',import.meta.url),'utf8'),seen=new Set(),queue=['direct.mjs'];let eager='';
 while(queue.length){const name=queue.pop();if(seen.has(name))continue;seen.add(name);const text=await readFile(new URL('../dist/'+name,import.meta.url),'utf8');eager+=text;for(const m of text.matchAll(/\bimport(?:[^;\n]*?from)?["']\.\/(direct-[-a-zA-Z0-9]+\.mjs)["']/g))queue.push(m[1]);}
 assert.match(eager,/import\(["']\.\/direct-indicator-extended-/);assert.doesNotMatch(eager,/Historical Volatility|Parabolic SAR|经典枢轴/);
 assert.ok(gzipSync(code,{level:9}).length<=58605,'rc.44 core must stay within approved rc.43 57,605 B +1000 B budget');
 const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');assert.doesNotMatch(html,/import\(["']\.\/direct-/);
});
