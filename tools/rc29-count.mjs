import {runDrawCount} from './draw-count.mjs';
import {writeFile} from 'node:fs/promises';
const rows=[];for(const candles of [10000,50000,100000])for(const trades of [2000,10000])for(const visible of [2000,5000,...(candles===10000?[10000]:[])]){
 const before=await runDrawCount('../Lumen-0.6.2-rc.28.bak-20261206-175337',{candles,trades,visible}),after=await runDrawCount('.',{candles,trades,visible});
 const delta=(a,b)=>Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,(b[k]||0)-(a[k]||0)]).filter(([,v])=>v));
 rows.push({candles,trades,visible,beforeBars:before.actualBars,afterBars:after.actualBars,canvasDelta:delta(before.total,after.total),domBefore:before.dom,domAfter:after.dom,domWriteDelta:delta(before.dom.writes,after.dom.writes)});
}
await writeFile('tools/rc29-counter-results.json',JSON.stringify(rows,null,2)+'\n');console.log(rows.map(({domBefore,domAfter,...r})=>r));
