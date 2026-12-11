import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedFlowTrade,flowTradeKey,flowGroups,aggregateWalletFlow,createWalletFlow} from '../src/wallet-flow.mjs';
const trade=(extra={})=>({time:1000,price:10,size:2,side:'buy',wallet:'sample:A',chain:'sample',tx:'sample:tx',logIndex:1,usd:20,labels:[],...extra});
test('cross-chain validation and transaction/log/id deduplication retain distinct fills and receipts',()=>{
 const model=createWalletFlow({storage:null});assert.equal(model.addTrades([trade(),trade()]),1);assert.equal(model.addTrades([trade()]),0);
 model.addTrades([trade({logIndex:2}),trade({chain:'other'}),trade({tx:'different',id:'one',logIndex:undefined})]);assert.equal(model.count,4);
 assert.notEqual(flowTradeKey(checkedFlowTrade(trade({chain:'SOL'}))),flowTradeKey(checkedFlowTrade(trade({chain:'sol'}))));
 const list=model.list();list[0].labels.push('fake');assert.deepEqual(model.list()[0].labels,[]);
 for(const value of [{size:-1},{usd:NaN},{time:1.5},{side:'transfer'},{wallet:''},{labels:['']},{logIndex:-1}])assert.throws(()=>model.addTrades([trade(value)]),/WalletFlow/);
 assert.equal(model.count,4,'invalid batches are atomic');model.clear();assert.equal(model.count,0);
});
test('whales use known USD; watched/smart/custom need actual names or supplied labels',()=>{
 const options={whaleUsd:100,quoteIsUsd:false,watched:['sample:A']};
 assert.deepEqual(flowGroups(checkedFlowTrade(trade({usd:120,labels:['smart','strategy-7']})),options),['smart','strategy-7','whale','watched']);
 const unknown=checkedFlowTrade(trade({usd:undefined,wallet:'other',labels:['whale']}));assert.deepEqual(flowGroups(unknown,options),[]);
 assert.ok(flowGroups(unknown,{...options,quoteIsUsd:true,whaleUsd:10}).includes('whale'));
 const model=createWalletFlow({options:{watched:['sample:A'],whaleUsd:50},storage:null});model.addTrades([trade(),trade({logIndex:2,wallet:'B',usd:200,labels:['smart']})]);
 model.setFilter({group:'whale'});assert.equal(model.filtered()[0].wallet,'B');model.setFilter({group:'watched'});assert.equal(model.filtered()[0].wallet,'sample:A');model.setFilter({group:'custom',label:'smart'});assert.equal(model.filtered().length,1);model.setFilter({group:'all',minUsd:500});assert.equal(model.filtered().length,0);
});
test('candle net flow, counts, cumulative values and actual gaps are aggregated without filling bars',()=>{
 const trades=[trade({time:10,usd:20}),trade({time:20,side:'sell',size:1,usd:10}),trade({time:60010,usd:40}),trade({time:120010,usd:undefined})].map(checkedFlowTrade);
 const result=aggregateWalletFlow(trades,[0,120000],60000);assert.deepEqual([...result.net],[10,0]);assert.deepEqual([...result.cumulative],[10,10]);assert.deepEqual([...result.buys],[1,1]);assert.deepEqual([...result.sells],[1,0]);assert.deepEqual([...result.unknown],[0,1]);
 const base=aggregateWalletFlow(trades,[0],180000,{unit:'base'});assert.deepEqual([...base.net],[5]);
 const model=createWalletFlow({storage:null});model.addTrades(trades.slice().reverse().map((t,i)=>({...t,id:i,tx:undefined,logIndex:undefined})));const a=model.aggregate([0,120000],60000,'identity');assert.equal(model.aggregate([0,120000],60000,'identity'),a,'redraw reuses the aggregate');model.setFilter({minUsd:30});assert.notEqual(model.aggregate([0,120000],60000,'identity'),a);
});
test('filters persist per scope, unknown versions are ignored and disabled panes stay disabled',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const a=createWalletFlow({scope:'spot',storage});a.setFilter({group:'custom',label:'smart',minUsd:25});const b=createWalletFlow({scope:'spot',storage}),c=createWalletFlow({scope:'perp',storage});assert.deepEqual(b.filter,a.filter);assert.equal(c.filter.group,'all');
 a.addTrades([trade()]);assert.equal(a.options.enabled,true);a.configure({enabled:false});a.addTrades([trade({logIndex:9})]);assert.equal(a.options.enabled,false);assert.equal(a.replaceTrades([trade()]),0);assert.equal(a.count,1);
 data.set('lumen.wallet-flow.v1:new',JSON.stringify({version:9,filter:{group:'whale'}}));assert.equal(createWalletFlow({scope:'new',storage}).filter.group,'all');
});
test('case-sensitive chain wallets remain distinct in grouping and address hiding',async()=>{
 const {walletIdentity,createWalletVisibility}=await import('../src/wallet-events.mjs');
 const model=createWalletFlow({storage:null});model.addTrades([trade({chain:'solana',wallet:'AbC',tx:'t1'}),trade({chain:'solana',wallet:'abc',tx:'t2'})]);const [a,b]=model.markerTrades();assert.notEqual(walletIdentity(a),walletIdentity(b));const visibility=createWalletVisibility('sample',null);visibility.hide(a);assert.equal(visibility.allows(a),false);assert.equal(visibility.allows(b),true);
});
test('authoritative snapshot corrections replace values while append replay remains deduplicated',()=>{
 const model=createWalletFlow({storage:null});model.addTrades([trade()]);const revision=model.revision;assert.equal(model.addTrades([trade({size:4,usd:40})]),0);assert.equal(model.list()[0].size,2);model.replaceTrades([trade({size:4,usd:40})]);assert.equal(model.list()[0].size,4);assert.ok(model.revision>revision);const stable=model.revision;model.replaceTrades([trade({size:4,usd:40})]);assert.equal(model.revision,stable);
});
test('flow pane paints positive/negative net bars about zero and a separate cumulative line',async()=>{
 const {drawWalletFlow}=await import('../src/wallet-flow-view.mjs');const events=[];const ctx={save(){},restore(){},beginPath(){},rect(){},clip(){},setLineDash(){},moveTo(){},lineTo(){},stroke(){events.push(['line',this.strokeStyle,this.lineWidth]);},fillRect(x,y,w,h){events.push(['bar',this.fillStyle,x,y,w,h]);}};
 const data={net:Float64Array.from([10,-5,0]),cumulative:Float64Array.from([10,5,5])};const before=[...data.net];const range=drawWalletFlow(ctx,data,{start:0,end:3,x:i=>20+i*20,top:0,bottom:104,width:100,step:20,up:'green',down:'red',accent:'blue',grid:'weak'});
 assert.deepEqual(range,{min:-10,max:10});const bars=events.filter(e=>e[0]==='bar');assert.equal(bars.length,2);assert.equal(bars[0][1],'green');assert.equal(bars[1][1],'red');assert.ok(bars[0][3]<bars[1][3]);assert.ok(bars.every(b=>b[4]>0&&b[5]>0));assert.ok(events.some(e=>e[0]==='line'&&e[1]==='blue'&&e[2]===1.25));assert.deepEqual([...data.net],before);
});
test('empty wallet history never reserves a pane, including enabled→clear and explicit empty embeds',async()=>{
 const {flowPaneVisible}=await import('../src/wallet-flow-view.mjs'),m=createWalletFlow({options:{enabled:true},storage:null});assert.equal(flowPaneVisible(m),false);m.addTrades([trade()]);assert.equal(flowPaneVisible(m),true);m.setFilter({minUsd:1e9});assert.equal(flowPaneVisible(m),true,'filtered-empty is not absent history');m.clear();assert.equal(m.options.enabled,true);assert.equal(flowPaneVisible(m),false);m.addTrades([trade()]);assert.equal(flowPaneVisible(m),true);m.configure({enabled:false});assert.equal(flowPaneVisible(m),false);
});
test('flow legend separates visible window, hovered candle, full filtered history and unvalued counts',async()=>{
 const {flowReadout}=await import('../src/wallet-flow-view.mjs'),d={net:[10,0,-2],buys:[1,0,0],sells:[0,0,1],unknown:[0,0,1],cumulative:[10,10,8]};assert.equal(flowReadout(d,1,2,null,'USD',String),'可见区间 净 0 USD · 买0/卖0 · 总计 Σ 8');assert.equal(flowReadout(d,0,3,null,'ETH',String),'可见区间 净 8 ETH · 买1/卖1 · 总计 Σ 8 · 1笔未估值');assert.equal(flowReadout(d,0,3,1,'USD',String),'当前K线 净 0 USD · 买0/卖0 · 总计 Σ 8');assert.match(flowReadout(d,0,1,null,'USD',String),/净 10 USD/);assert.deepEqual(d.net,[10,0,-2]);
});
