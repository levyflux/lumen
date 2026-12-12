import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {summarize} from '../benchmarks/history/summary.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const data=JSON.parse(await read('docs/perf/history.json'));
test('warm history report matches its runner, measured bounds and delivery counts',async()=>{
  for(const [key,file] of [['fixture','fixture.mjs'],['runner','run.mjs']]){
    const digest=createHash('sha256').update(await read('benchmarks/history/'+file)).digest('hex');
    assert.equal(digest,data.meta[key]);
  }
  const cells=summarize(data);
  assert.equal(cells.length,9);
  for(const cell of cells){
    const group=data.samples.filter(x=>x.engine===cell.engine&&x.count===cell.count);
    const median=f=>group.map(f).sort((a,b)=>a-b)[1];
    assert.equal(cell.p95Ms,median(x=>x.steps.toSorted((a,b)=>b-a)[1]));
    assert.equal(cell.retainedMB,median(x=>(x.after.js-x.before.js+x.after.buffers-x.before.buffers)/1e6));
  }
  const incomplete=structuredClone(data);
  incomplete.samples.find(s=>s.engine==='advanced').requests[0].delivered=329;
  assert.throws(()=>summarize(incomplete),/history delivery/);
  assert.throws(()=>summarize({...data,samples:data.samples.slice(1)}),/27/);
});
test('each README publishes all three libraries and their measured values under the warm clock',async()=>{
  const cells=summarize(data);
  const engines=['lumen','lwc','advanced'];
  const decimal=new Intl.NumberFormat('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
  const expected=[...[10000,100000,1000000].map(n=>['loadMs',n]),['oldestMs',1e6],['latestMs',1e6],['p95Ms',1e6],['retainedMB',1e6],['gzip',0]]
    .map(([key,n])=>engines.map(engine=>key==='gzip'?data.meta.assets[engine].gzip.toLocaleString('en-US'):
      decimal.format(cells.find(c=>c.engine===engine&&c.count===n)[key])));
  for(const file of ['README.md','README.zh-CN.md']){
    const text=await read(file);
    const section=text.split('<a id="performance"></a>')[1].split('<details>')[0];
    assert.match(section,/TradingView Lightweight Charts 5\.3\.0 \| TradingView Advanced Charts 33\.1\.0/);
    assert.doesNotMatch(text,/Not benchmarked|未基准测试/i);
    const rows=section.split('\n').filter(line=>line.startsWith('| ')).slice(1);
    assert.deepEqual(rows.map(line=>line.split('|').slice(2,-1).map(v=>v.trim())),expected);
    for(const url of ['docs/perf/history.json','docs/performance.md#three-library-history-benchmark',
      'benchmarks/README.md#three-library-history-benchmark'])assert.ok(section.includes(url));
  }
});
