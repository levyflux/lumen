import test from 'node:test';
import assert from 'node:assert/strict';
import {registerDatafeed,unregisterDatafeed,listDatafeeds,createDatafeedController,intervalMilliseconds} from '../src/datafeeds.mjs';
import {createBinanceFeed} from '../examples/plugins/binance-rest-ws.mjs';
import {createCsvFeed,parseCSV} from '../examples/plugins/csv-feed.mjs';
const bar=(time,close=3)=>({time,open:2,high:5,low:1,close,volume:4});
const info=()=>({symbol:'TEST',priceScale:100,intervals:['1m','5m']});
function harness(){const writes=[],events=[];return {writes,events,target:{setData:(...v)=>writes.push(['data',...v]),update:b=>writes.push(['update',b]),setTrades:rows=>writes.push(['trades',rows]),setLoading:v=>writes.push(['loading',v]),setHistoryNote:v=>writes.push(['note',v])},emit:(type,value)=>events.push({type,value})};}
test('datafeed registry and info validation fail clearly and never fabricate missing rows',async()=>{
 const h=harness(),feed={info,history:async()=>[bar(0),bar(120000)],subscribe:()=>()=>{}};
 registerDatafeed('fixture',feed);assert.ok(listDatafeeds().includes('fixture'));assert.throws(()=>registerDatafeed('fixture',feed),/already/);assert.throws(()=>registerDatafeed('bad',{...feed,info:()=>({...info(),priceScale:0})}),/priceScale/);
 const c=createDatafeedController(h.target,{emit:h.emit,now:()=>240000});await c.load('fixture','1m');assert.equal(h.writes.findLast(r=>r[0]==='data')[1].length,2);assert.deepEqual(c.gaps,[{from:60000,to:120000,missing:1}]);assert.equal(h.events.filter(e=>e.type==='gap').length,1);
 await assert.rejects(c.setInterval('15m'),/does not support/);assert.equal(c.interval,'1m');c.destroy();assert.equal(unregisterDatafeed('fixture'),true);
 assert.throws(()=>intervalMilliseconds('1M'),/interval/);assert.equal(intervalMilliseconds('4h'),14400000);
});
test('history/stream race merges real updates, old generations and disposed streams cannot write',async()=>{
 const h=harness(),pending=[],callbacks=[];let stopped=0;
 const feed={info,history:()=>new Promise(resolve=>pending.push(resolve)),subscribe:(opts,onBar,onTrade)=>{callbacks.push({onBar,onTrade,interval:opts.interval});return ()=>stopped++;}};
 const c=createDatafeedController(h.target,{emit:h.emit});const first=c.load(feed,'1m');callbacks[0].onBar(bar(60000,4));
 pending[0]([bar(0),bar(60000)]);await first;assert.equal(h.writes.findLast(w=>w[0]==='data')[1].at(-1).close,4);
 callbacks[0].onBar(bar(120000));assert.equal(h.writes.filter(w=>w[0]==='update').length,1);
 callbacks[0].onTrade({time:120001,side:'buy',wallet:'actual label',price:3,amount:1});assert.equal(h.events.filter(e=>e.type==='trade').length,1);
 h.events.find(e=>e.type==='trade').value.trade.price=999;callbacks[0].onTrade({time:120002,side:'sell',wallet:'another real label',price:4,amount:1});assert.equal(h.writes.findLast(w=>w[0]==='trades')[1][0].price,3,'event payload does not mutate retained fills');
 const second=c.setInterval('5m');const before=h.writes.length;callbacks[0].onBar(bar(180000));assert.equal(h.writes.length,before);assert.equal(stopped,1);c.destroy();pending[1]([bar(0)]);await second;callbacks[1].onBar(bar(300000));assert.equal(stopped,2);assert.equal(h.writes.length,before);
});
test('invalid history/live values report errors and release subscriptions',async()=>{
 const h=harness();let onBar,unsub=0;
 const feed={info,history:async()=>[bar(0),bar(0)],subscribe:(opts,cb)=>{onBar=cb;return ()=>unsub++;}};
 const c=createDatafeedController(h.target,{emit:h.emit});await assert.rejects(c.load(feed,'1m'),/ordered unique/);assert.equal(unsub,1);assert.equal(h.events.filter(e=>e.type==='error').length,1);
 feed.history=async()=>[bar(0)];await c.load(feed,'1m');onBar({...bar(60000),volume:-1});assert.equal(h.writes.filter(w=>w[0]==='update').length,0);assert.match(h.events.at(-1).value.message,/Invalid OHLCV/);onBar(bar(-60000));assert.match(h.events.at(-1).value.message,/older/);c.destroy();
});
test('Binance browser adapter maps public REST/WS fields, clips the API limit and unsubscribes',async()=>{
 const urls=[],errors=[];let socket;
 class Socket{constructor(url){this.url=url;socket=this;}close(){this.closed=true;}}
 const feed=createBinanceFeed({fetch:async(url,opts)=>{urls.push([new URL(url),opts]);return {ok:true,json:async()=>[[1000,'2','5','1','3','4']]};},WebSocket:Socket,onError:e=>errors.push(e.message)});
 const history=await feed.history({interval:'1m',from:0,to:5000,limit:2000});assert.deepEqual(history,[bar(1000)]);assert.equal(urls[0][0].searchParams.get('limit'),'1000');assert.equal(urls[0][0].pathname,'/api/v3/klines');assert.ok(urls[0][1].signal);
 const updates=[],stop=feed.subscribe({interval:'1m'},b=>updates.push(b));assert.match(socket.url,/ethusdt@kline_1m$/);socket.onmessage({data:JSON.stringify({k:{t:1000,o:'2',h:'5',l:'1',c:'4',v:'4'}})});assert.deepEqual(updates,[bar(1000,4)]);socket.onerror();assert.equal(errors.length,1);stop();assert.ok(socket.closed);assert.equal(socket.onmessage,null);
 await assert.rejects(feed.history({interval:'2m'}),/Unsupported/);
 const failing=createBinanceFeed({fetch:async()=>({ok:false,status:451})});await assert.rejects(failing.history({interval:'1m',from:0,to:10,limit:1}),/451/);
});
test('CSV parser supports quoted values, File.text and static bars; preserves timestamps/gaps',async()=>{
 const text='time,open,high,low,close,volume\n"0",2,5,1,3,4\n120000,2,5,1,4,8';assert.deepEqual(parseCSV(text),[bar(0),{...bar(120000,4),volume:8}]);
 const feed=createCsvFeed({text:async()=>text});const rows=await feed.history({interval:'1m',from:0,to:120000,limit:2});assert.equal(rows.length,2);assert.equal(rows[1].time,120000);assert.equal(typeof feed.subscribe({},()=>{}),'function');
 await assert.rejects(feed.history({interval:'5m',from:0,to:120000,limit:2}),/only/);assert.throws(()=>parseCSV('t,o\n1,2'),/requires/);assert.throws(()=>parseCSV('time,open,high,low,close,volume\n1,2,3,1,,4'),/empty|column/);
 const selected=await createCsvFeed(rows).history({interval:'1m',from:1,to:120000,limit:1});assert.deepEqual(selected,[rows[1]]);
});
test('empty history is explicit, gaps update incrementally, and primitive rejections become clear errors',async()=>{
 const h=harness();let cb;const feed={info,history:async()=>[],subscribe:(opts,onBar)=>{cb=onBar;return ()=>{};}};
 const c=createDatafeedController(h.target,{emit:h.emit});await c.load(feed,'1m');assert.ok(h.writes.some(w=>w[0]==='note'&&/暂无/.test(w[1])));cb(bar(0));cb(bar(120000));cb(bar(120000,4));assert.deepEqual(c.gaps,[{from:60000,to:120000,missing:1}]);const copy=c.gaps;copy[0].missing=99;assert.equal(c.gaps[0].missing,1);c.destroy();
 const fail=createDatafeedController(h.target,{emit:h.emit});await assert.rejects(fail.load({...feed,history:async()=>{throw 'offline';}},'1m'),/offline/);fail.destroy();
});
test('blocked Binance history never opens the deferred WS, and stream failure reports once',async()=>{
 let sockets=0,notices=0;class Socket{constructor(){sockets++;}close(){}}
 const feed=createBinanceFeed({fetch:async()=>({ok:false,status:451}),WebSocket:Socket,onError:()=>notices++});const stop=feed.subscribe({interval:'1m'},()=>{});await assert.rejects(feed.history({interval:'1m',from:0,to:1,limit:1}),/451/);assert.equal(sockets,0);stop();assert.equal(notices,0);
 let socket;class Open{constructor(){socket=this;}close(){}}
 const online=createBinanceFeed({fetch:async()=>({ok:true,json:async()=>[]}),WebSocket:Open,onError:()=>notices++});const end=online.subscribe({interval:'1m'},()=>{});await online.history({interval:'1m',from:0,to:1,limit:1});socket.onerror();socket.onclose();assert.equal(notices,1);end();
});
test('a datafeed onTrade callback accepts cross-chain wallet-flow events without legacy conversion',async()=>{
 const h=harness(),received=[];let onTrade;const feed={info,history:async()=>[bar(0)],subscribe:(request,onBar,trade)=>{onTrade=trade;return ()=>{};}};
 const c=createDatafeedController({...h.target,addWalletTrades:rows=>received.push(...rows)},{emit:h.emit});await c.load(feed,'1m');onTrade({time:1,price:3,size:2,side:'buy',wallet:'Sample base58 wallet',chain:'solana',tx:'SampleTx',id:'fill-1',labels:['host-label'],usd:6});assert.equal(received[0].size,2);assert.equal(received[0].chain,'solana');assert.deepEqual(received[0].labels,['host-label']);c.destroy();
});
test('wallet-flow source replacement clears prior fills while interval changes retain them',async()=>{
 const h=harness();let resets=0;const feed={info,history:async()=>[bar(0)],subscribe:()=>()=>{}};
 const c=createDatafeedController({...h.target,resetWalletFlow:()=>resets++},{emit:h.emit});await c.load(feed,'1m');await c.setInterval('5m');assert.equal(resets,0);await c.load({...feed},'1m');assert.equal(resets,1);c.destroy();
});
