import {runDrawCount} from './draw-count.mjs';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve('.'),before=resolve('../Lumen-0.6.2-rc.44.pre45.bak-20261208-224116'),cases=[];
for(const options of [{candles:10000,trades:0,visible:90},{candles:10000,trades:2000,visible:2000},{candles:100000,trades:10000,visible:5000}]){
 const a=await runDrawCount(before,options),b=await runDrawCount(root,options);
 const keys=['fillRect','fillText','measureText','stroke','beginPath','save','restore','drawImage','clearRect'];const count=r=>Object.fromEntries(keys.map(k=>[k,r.total[k]||0]));
 cases.push({options,before:count(a),after:count(b),beforeAllocations:a.allocations,afterAllocations:b.allocations,actualBars:b.actualBars,unchanged:JSON.stringify(count(a))===JSON.stringify(count(b))});
}
const report={method:'One actual production renderFrame pan after warmup, same mock canvas/DOM and inputs. rc.44 backup read-only versus current rc.45. Counts are not browser time or heap profiles.',cases};await writeFile('tools/rc45c-draw-results.json',JSON.stringify(report,null,2)+'\n');console.table(cases.map(c=>({bars:c.options.visible,trades:c.options.trades,unchanged:c.unchanged,beforeFill:c.before.fillRect,afterFill:c.after.fillRect,beforeStroke:c.before.stroke,afterStroke:c.after.stroke,allocations:c.afterAllocations.scratchBuffers})));if(cases.some(c=>!c.unchanged))throw Error('Inspect changed redraw counts');
