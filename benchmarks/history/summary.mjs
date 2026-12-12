import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const engines=['lumen','lwc','advanced'];
const counts=[10000,100000,1000000];
const median=values=>values.sort((a,b)=>a-b)[1];
const valid=n=>Number.isFinite(n)&&n>0;
export function summarize({meta,samples}){
  if(samples.length!==27)throw Error('Expected 27 measurements');
  const cells=[];
  for(const engine of engines){
    const info=meta.assets[engine];
    if(!meta.versions[engine]||!valid(info.gzip)||!valid(info.scripts)||!/^[a-f0-9]{64}$/.test(info.digest))
      throw Error('Incomplete assets for '+engine);
    for(const count of counts){
      const trials=samples.filter(s=>s.engine===engine&&s.count===count);
      if(trials.map(t=>t.rep).sort().join()!=='1,2,3')throw Error('Missing or repeated trial');
      for(const row of trials){
        if(row.last!==Date.UTC(2026,10,30,23,59)||row.last-row.first!==(count-1)*60000||
          ![row.load,row.oldest,row.latest].every(valid)||row.steps.length!==24||!row.steps.every(valid)||
          ![row.before.js,row.before.buffers,row.after.js,row.after.buffers].every(valid))
          throw Error('Invalid history sample');
        if(engine==='advanced'&&(row.requests.filter(q=>q.delivered>0).length!==1||row.requests[0].delivered!==count))
          throw Error('Expected a single history delivery');
      }
      const mid=fn=>median(trials.map(fn));
      cells.push({engine,count,loadMs:mid(row=>row.load),oldestMs:mid(row=>row.oldest),latestMs:mid(row=>row.latest),
        heapMB:mid(({before,after})=>(after.js-before.js)/1e6),
        retainedMB:mid(({before,after})=>(after.js+after.buffers-before.js-before.buffers)/1e6),
        p95Ms:mid(row=>[...row.steps].sort((a,b)=>a-b)[Math.ceil(.95*row.steps.length)-1])});
    }
  }
  return cells;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const input=process.argv[2]??new URL('../../docs/perf/history.json',import.meta.url);
  const report=JSON.parse(await readFile(input));
  console.table(report.meta.assets);
  console.table(summarize(report));
}
