import test from 'node:test';
import assert from 'node:assert/strict';
import {runBacktest,runBacktestAsync,createBacktestSession,backtestStats,feeFraction} from '../src/backtest-engine.mjs';
import {runSweep,sweepWithWorker} from '../src/backtest-sweep.mjs';
import {registerIndicator,unregisterIndicator} from '../src/indicator-registry.mjs';
import {placeBacktestEvents} from '../src/backtest-markers.mjs';
const bars=prices=>prices.map((close,i)=>({time:Date.UTC(2026,11,3)+i*60000,open:close,high:close+1,low:close-1,close,volume:2}));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
// Worked ledger fixtures, not network/backfill data. Capital is mark-to-market
// PnL accounting, size in base units; fees on entry and exit notional. Each
// strategy acts only after observing that bar's OHLC. Final bar liquidates.
test('long and short wins use the signal bar close and force final liquidation',()=>{
 for(const [prices,side]of [[[100,110],'long'],[[100,90],'short']]){const r=runBacktest(bars(prices),{initialCapital:1000,strategy:c=>{if(!c.i)c[side]();}});assert.equal(r.trades.length,1);assert.equal(r.trades[0].pnl,10);assert.equal(r.stats.netProfit,10);near(r.stats.netPercent,1);assert.equal(r.stats.winRate,100);assert.equal(r.stats.profitFactor,null);assert.equal(r.stats.profitFactorInfinite,true);assert.equal(r.trades[0].reason,'end');assert.deepEqual(r.equity.map(p=>p.equity),[1000,1010]);}
});
test('hand-computed fees and adverse slippage apply per side for long and short',()=>{
 const long=runBacktest(bars([100,110]),{strategy:c=>{if(!c.i)c.long();},initialCapital:1000,size:2,fees:{bps:10},slippage:100});const t=long.trades[0];near(t.entryPrice,101);near(t.exitPrice,108.9);near(t.entryFee,.202);near(t.exitFee,.2178);near(t.pnl,15.3802);near(long.equity[0].equity,997.798);
 const short=runBacktest(bars([100,90]),{strategy:c=>{if(!c.i)c.short();},initialCapital:1000,size:2,fees:.001,slippage:100}).trades[0];near(short.entryPrice,99);near(short.exitPrice,90.9);near(short.pnl,15.8202);near(feeFraction({fraction:.001}),.001);
});
test('drawdown includes open-position equity and initial capital',()=>{
 const r=runBacktest(bars([100,110,99]),{strategy:c=>{if(!c.i)c.long();},initialCapital:100});assert.deepEqual(r.equity.map(p=>p.equity),[100,110,99]);near(r.stats.maxDrawdown,10);near(r.stats.maxDrawdownAmount,11);near(r.stats.netProfit,-1);assert.equal(r.stats.sharpe,null);
 const s=backtestStats([{time:0,equity:110},{time:86400000,equity:99},{time:172800000,equity:108.9}],[],100,86400000,252),mean=.1/3,sd=Math.sqrt(((.1-mean)**2+(-.1-mean)**2+(.1-mean)**2)/2);near(s.sharpe,mean/sd*Math.sqrt(252));
});
test('flat/no-trade output is finite JSON with explicit unavailable ratios',()=>{
 const r=runBacktest(bars([100,100,100]),{strategy:()=>{}});assert.deepEqual(r.trades,[]);assert.equal(r.stats.netProfit,0);assert.equal(r.stats.winRate,0);assert.equal(r.stats.maxDrawdown,0);assert.equal(r.stats.sharpe,null);assert.equal(r.stats.profitFactor,null);assert.equal(r.stats.profitFactorInfinite,false);assert.deepEqual(JSON.parse(JSON.stringify(r)),r);
});
test('reversals, same-side signals and last intent on a bar have no pyramiding',()=>{
 const r=runBacktest(bars([100,110,105]),{strategy:c=>{if(c.i===0)c.long();else c.short();},initialCapital:1000});assert.deepEqual(r.trades.map(t=>t.pnl),[10,5]);assert.equal(r.trades[0].reason,'reverse');assert.equal(r.events.length,4);
 assert.equal(runBacktest(bars([100,110]),{strategy:c=>{c.long();c.close();}}).trades.length,0);
});
test('strategies cannot access future bars or indicator indexes; bars/position snapshots are immutable',()=>{
 for(const strategy of [c=>c.barAt(c.i+1),c=>c.high(c.i+1),c=>c.indicator('EMA',{period:1},'value',c.i+1)])assert.throws(()=>runBacktest(bars([100,110]),{strategy}),/look-ahead/);
 assert.throws(()=>runBacktest(bars([100,110]),{strategy:c=>{c.bar.close=0;}}),TypeError);
 assert.throws(()=>runBacktest(bars([100,110]),{strategy:c=>{if(!c.i)c.long();else c.position.quantity=999;}}),TypeError);
 assert.throws(()=>runBacktest(bars([100,110]),{strategy:async()=>{}}),/synchronous/);
});
test('one runner per indicator/params advances once per observed bar and its buffer excludes future input',()=>{
 let computes=0,updates=0;registerIndicator({id:'BT_TEST',name:'Backtest guard',pane:'overlay',inputs:[],outputs:[{key:'value',label:'V',style:'line',color:'accent'}],compute(c){computes++;assert.equal(c.close(c.length),undefined);return {value:Array.from({length:c.length},(_,i)=>c.close(i))};},update(c,i){updates++;assert.equal(c.close(c.length),undefined);return {value:c.close(i)};}});
 try{runBacktest(bars([100,110,105]),{strategy:c=>{assert.equal(c.indicator('BT_TEST'),c.bar.close);assert.equal(c.indicator('BT_TEST'),c.price());}});assert.equal(computes,1);assert.equal(updates,2);}finally{unregisterIndicator('BT_TEST');}
});
test('invalid inputs fail clearly, history is not reordered or fabricated',()=>{
 const data=bars([100,110]);for(const options of [{fees:-1},{fees:{bps:10001}},{slippage:10000},{initialCapital:0},{size:NaN},{strategy:'unknown'}])assert.throws(()=>runBacktest(data,options));assert.throws(()=>runBacktest([]),/history/);assert.throws(()=>runBacktest([data[1],data[0]]),/ordered/);assert.throws(()=>runBacktest([data[0],data[0]]),/unique/);
 const gaps=bars([100,110,105]);gaps[1].time+=60000;gaps[2].time+=120000;assert.equal(runBacktest(gaps,{strategy:()=>{}}).equity.length,3);
});
test('sweep equals individual runs, supports 1D/2D grids and custom closure fallback',async()=>{
 const data=bars(Array.from({length:70},(_,i)=>100+Math.sin(i/4)*8)),grid={fast:[2,3],slow:[5,8]};const sweep=await runSweep(data,{strategy:'EMA_CROSS',grid});assert.equal(sweep.cells.length,4);for(const cell of sweep.cells)assert.deepEqual(cell.stats,runBacktest(data,{strategy:'EMA_CROSS',params:cell.params}).stats);
 const custom=await sweepWithWorker(data,{grid:{n:[1,2]},strategy:c=>{if(!c.i)c.long(c.params.n);}});assert.equal(custom.execution,'cooperative');assert.equal(custom.cells.length,2);await assert.rejects(runSweep(data,{grid:{}}),/one or two/);
});
test('async runs and fallback sweeps cancel without emitting a completed result',async()=>{
 const controller=new AbortController(),data=bars(Array(2000).fill(100));await assert.rejects(runBacktestAsync(data,{signal:controller.signal,strategy:()=>{},onProgress(){controller.abort();}}),{name:'AbortError'});
 const abort=new AbortController();await assert.rejects(runSweep(bars([100,110]),{strategy:c=>{if(!c.i)c.long();},grid:{x:[1,2]},signal:abort.signal,onProgress(){abort.abort();}}),{name:'AbortError'});
 const session=createBacktestSession(data,{strategy:()=>{}});session.step(1);assert.equal(session.done,false);assert.throws(()=>session.result(),/not complete/);
});
test('Blob module Worker runs only named bundled strategies and cleans its URL/resources',async()=>{
 let terminated=0,revoked=0,source;const env={Blob:class{constructor(parts){source=parts.join('');}},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){revoked++;}},Worker:class{constructor(){queueMicrotask(()=>this.onmessage({data:{type:'ready'}}));}postMessage({bars,options}){runSweep(bars,options).then(value=>this.onmessage({data:{type:'result',value}}));}terminate(){terminated++;}}};
 const r=await sweepWithWorker(bars([100,110]),{grid:{fast:[1],slow:[2]},strategy:'EMA_CROSS'},env);assert.equal(r.execution,'worker');assert.ok(source.includes('direct-backtest-worker.mjs'));assert.equal(terminated,1);assert.equal(revoked,1);
 const broken={...env,Worker:class{constructor(){queueMicrotask(()=>this.onerror({preventDefault(){}}));}terminate(){}}};assert.equal((await sweepWithWorker(bars([100,110]),{grid:{fast:[1],slow:[2]}},broken)).execution,'cooperative');
});
test('backtest glyph placement avoids protected zones and other events deterministically',()=>{
 const view={from:0,to:10,top:0,bottom:100,width:100,step:10,project:()=>({x:50,y:50})},events=[{time:1,price:100,side:'buy',action:'多入'},{time:2,price:101,side:'sell',action:'多出'}],avoid=[{left:0,right:100,top:57,bottom:72,kind:'price'}];
 const a=placeBacktestEvents(events,view,avoid);assert.deepEqual(a,placeBacktestEvents(events,view,avoid));for(const p of a)assert.ok(p.box.bottom<=avoid[0].top||p.box.top>=avoid[0].bottom);assert.equal(placeBacktestEvents(events,view,[{left:0,right:100,top:0,bottom:100}]).length,0);
});
