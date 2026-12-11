import test from 'node:test';
import assert from 'node:assert/strict';
import {runSweep} from '../src/backtest-sweep.mjs';
import {heatmapScale} from '../src/backtest-heatmap.mjs';
const bars=Array.from({length:40},(_,i)=>({time:1000+i*60000,open:100,high:102,low:98,close:100+Math.sin(i),volume:1}));
test('EMA sweep marks fast >= slow invalid rather than a real zero-profit run; host strategies keep their own policy',async()=>{
 const options={strategy:'EMA_CROSS',grid:{fast:[2,5],slow:[3,5]}},result=await runSweep(bars,options);assert.equal(result.cells.length,4);assert.equal(result.cells.filter(c=>c.valid===false).length,2);for(const c of result.cells)if(c.params.fast>=c.params.slow){assert.equal(c.stats,null);assert.match(c.reason,/fast < slow/);}else assert.ok(c.stats);assert.deepEqual(JSON.parse(JSON.stringify(result)),result);
 const host=await runSweep(bars,{strategy:()=>{},grid:{fast:[5],slow:[2]}});assert.equal(host.cells[0].stats.netProfit,0);
});
test('heatmap is diverging around zero with a neutral zero/invalid cell and symmetric equal-magnitude intensity',()=>{
 const cells=[{stats:{netProfit:-10}},{stats:{netProfit:0}},{stats:{netProfit:10}},{valid:false,stats:null}],scale=heatmapScale(cells);assert.equal(scale.min,-10);assert.equal(scale.max,10);assert.equal(scale.color(cells[1]),scale.color(cells[3]));assert.match(scale.color(cells[0]),/242,54,69/);assert.match(scale.color(cells[2]),/8,153,129/);assert.equal(scale.color(cells[0]).split(',').at(-1),scale.color(cells[2]).split(',').at(-1));assert.equal(heatmapScale([]).max,0);
});
test('legend reports actual all-negative/all-positive extrema and distinguishes equal or empty grids',()=>{
 const cell=n=>({stats:{netProfit:n,tradeCount:1}}),loss=heatmapScale([cell(-10),cell(-2)]);assert.equal(loss.min,-10);assert.equal(loss.max,-2);assert.match(loss.note,/无盈利组合/);assert.notEqual(loss.color(cell(-2)),loss.color({valid:false}));const profit=heatmapScale([cell(2),cell(10)]);assert.equal(profit.min,2);assert.equal(profit.max,10);assert.equal(profit.note,'');
 const flat=heatmapScale([cell(-2),cell(-2)]);assert.equal(flat.equal,true);assert.match(flat.note,/结果相同/);assert.equal(flat.color(cell(-2)),flat.color({valid:false}));assert.match(heatmapScale([{valid:false}]).note,/无有效组合/);
});
test('no-trade cells are neutral and clickable; zero with trades is numeric and invalid cells are disabled',async()=>{
 const {heatmapCell}=await import('../src/backtest-heatmap.mjs'),empty={stats:{netProfit:0,tradeCount:0}},zero={stats:{netProfit:0,tradeCount:2}},invalid={valid:false,reason:'fast < slow',stats:null};assert.deepEqual(heatmapCell(empty,String),{disabled:false,empty:true,text:'—',title:'无成交 / no trades'});assert.equal(heatmapCell(zero,String).text,'0');assert.match(heatmapCell(invalid,String).title,/无效组合/);assert.equal(heatmapCell(invalid,String).disabled,true);const s=heatmapScale([empty,zero,{stats:{netProfit:-5,tradeCount:1}}]);assert.equal(s.color(empty),s.color(invalid));
});
