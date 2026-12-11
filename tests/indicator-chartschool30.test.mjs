import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
import {cases} from './fixtures/chartschool/cases.mjs';import {sheet,series} from './fixtures/chartschool/load.mjs';
import {loadBuiltinIndicators,createIndicatorRunner} from '../src/indicator-registry.mjs';import {indicatorMath} from '../src/indicator-math.mjs';
// External cached results, not regenerated expectations. Source pages and original
// filenames: fixtures/chartschool/SOURCES.md (owner download, public/no login).
// Tolerances are much tighter than sheet display rounding; CSV retains full Excel
// cached doubles. CCI permits 1e-9 for cancellation in average absolute deviation.
await loadBuiltinIndicators();
const near=(actual,expected,tolerance,where)=>assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,`${where}: ${actual} vs ${expected}, abs tolerance ${tolerance}`);
const prepare=spec=>{const rows=sheet(spec.name,spec.date),input=series(rows,{date:spec.date,...spec.columns}),runner=createIndicatorRunner(spec.id,spec.params);runner.setData(input);return {rows,input,runner,out:runner.get()};};
for(const spec of cases){
 test(spec.id+' external cached ChartSchool values '+(spec.absoluteWidth?'(absolute vs percent width documented)':'(all comparable rows)'),()=>{
  const {rows,out}=prepare(spec);for(const [key,column]of Object.entries(spec.outputs)){assert.equal(out[key].findIndex(Number.isFinite),spec.first[key],key+' warm-up');assert.ok(out[key].slice(0,spec.first[key]).every(Number.isNaN));let count=0;
   rows.forEach((r,i)=>{if(!Number.isFinite(r[column]))return;count++;const actual=spec.absoluteWidth?out[key][i]*Math.abs(r[5])/100:out[key][i];near(actual,r[column],spec.tolerance,`${spec.id}.${key} CSV data row${i+1}`);});assert.ok(count>=10,'must compare the full cached column, not one convenient value');
  }
 });
 test(spec.id+' external series incremental prefixes and last-bar replacement preserve results',()=>{const {input,out}=prepare(spec),runner=createIndicatorRunner(spec.id,spec.params);runner.setData({...input,length:1});runner.get();for(let length=2;length<=input.length;length++){runner.setData({...input,length},length-1);const got=runner.get();for(const key of Object.keys(out))assert.deepEqual(got[key],out[key].slice(0,length));}const bars=input.bars.slice(),last=input.length-1;bars[last*5+3]+=.00001;runner.setData({...input,bars},last);runner.get();runner.setData(input,last);assert.deepEqual(runner.get(),out,'replacement cannot compound the smoothing state');});
}
test('ADX14 Wilder sums, raw TR/DM and derived DX match the cached worksheet without seed shifting',()=>{
 const spec=cases.find(c=>c.id==='ADX'),{rows,out}=prepare(spec),m=indicatorMath();let counts={sums:0,dx:0};
 rows.forEach((r,i)=>{const previous=rows[i-1],tr=i?Math.max(r[2]-r[3],Math.abs(r[2]-previous[4]),Math.abs(r[3]-previous[4])):NaN,up=i?r[2]-previous[2]:NaN,down=i?previous[3]-r[3]:NaN,dmPlus=i?(up>0&&up>down?up:0):NaN,dmMinus=i?(down>0&&down>up?down:0):NaN;
  if(i){near(tr,r[5],1e-10,'TR');near(dmPlus,r[6],1e-10,'+DM1');near(dmMinus,r[7],1e-10,'−DM1');}
  const sums=[m.wilder('tr',tr,i,14)*14,m.wilder('plus',dmPlus,i,14)*14,m.wilder('minus',dmMinus,i,14)*14];if(Number.isFinite(r[8])){sums.forEach((s,k)=>near(s,r[8+k],1e-10,'Wilder sum'+k));counts.sums++;}
  if(Number.isFinite(r[15])){const total=out.plus[i]+out.minus[i],dx=total?100*Math.abs(out.plus[i]-out.minus[i])/total:0;near(dx,r[15],1e-10,'DX');counts.dx++;}
 });assert.deepEqual(counts,{sums:490,dx:490});
});
test('Bollinger sheet uses population sigma and its BandWidth is absolute, not percent',()=>{const {rows,out}=prepare(cases.find(c=>c.id==='BOLL'));for(let i=19;i<rows.length;i++){near((out.upper[i]-out.lower[i])/4,rows[i][6],1e-10,'population sigma');near(out.upper[i]-out.lower[i],rows[i][9],1e-10,'absolute BandWidth');}const normalized=prepare(cases.find(c=>c.id==='BBMETRICS'));assert.ok(Math.abs(normalized.out.bandwidth[19]-rows[19][9])>.1,'raw columns genuinely have different units; do not equate them silently');});
test('fixture hashes pin the owner-exported cached data, including blank cells',()=>{const manifest=JSON.parse(readFileSync(new URL('./fixtures/chartschool/SHA256.json',import.meta.url)));for(const [file,hash]of Object.entries(manifest))assert.equal(createHash('sha256').update(readFileSync(new URL('./fixtures/chartschool/'+file,import.meta.url))).digest('hex'),hash);const rows=sheet('soo',2);assert.ok(rows.slice(0,13).every(r=>Number.isNaN(r[7])),'missing closes remain missing, never imputed');});
