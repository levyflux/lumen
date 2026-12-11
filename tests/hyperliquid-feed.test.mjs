import test from 'node:test';
import assert from 'node:assert/strict';
import {createHyperliquidFeed} from '../examples/plugins/hyperliquid.mjs';
const candle={s:'ETH',i:'1m',t:60000,o:'100',h:'103',l:'99',c:'102',v:'12'};
test('Hyperliquid real snapshot request and candle WS lifecycle (mocked, no network)',async()=>{
 const sockets=[],requests=[],errors=[];
 class Socket{constructor(url){this.url=url;this.readyState=1;this.sent=[];sockets.push(this);}send(s){this.sent.push(JSON.parse(s));}close(){this.closed=true;}}
 const feed=createHyperliquidFeed({WebSocket:Socket,onError:e=>errors.push(e.message),fetch:async(url,options)=>{requests.push({url,...options});return {ok:true,json:async()=>[{...candle,t:120000},candle]};}});
 assert.equal(feed.info().symbol,'ETH PERP');const seen=[],stop=feed.subscribe({interval:'1m'},b=>seen.push(b));assert.equal(sockets.length,0);
 const rows=await feed.history({interval:'1m',from:0,to:180000,limit:1});assert.equal(rows.length,1);assert.equal(rows[0].time,120000);assert.deepEqual(JSON.parse(requests[0].body),{type:'candleSnapshot',req:{coin:'ETH',interval:'1m',startTime:0,endTime:180000}});
 const socket=sockets[0];assert.equal(socket.url,'wss://api.hyperliquid.xyz/ws');socket.onopen();assert.deepEqual(socket.sent[0],{method:'subscribe',subscription:{type:'candle',coin:'ETH',interval:'1m'}});
 socket.onmessage({data:JSON.stringify({channel:'candle',data:candle})});socket.onmessage({data:JSON.stringify({channel:'candle',data:[{...candle,t:120000}]})});assert.deepEqual(seen.map(b=>b.close),[102,102]);assert.deepEqual(seen[0],{time:60000,open:100,high:103,low:99,close:102,volume:12});
 socket.onerror();socket.onerror();assert.equal(errors.length,1);stop();assert.equal(socket.closed,true);assert.equal(socket.onmessage,null);assert.equal(socket.sent.at(-1).method,'unsubscribe');
});
test('Hyperliquid failure does not launch WS, unsupported interval rejected, cleanup safe',async()=>{
 let opened=0;const feed=createHyperliquidFeed({WebSocket:class{constructor(){opened++;}},fetch:async()=>({ok:false,status:451})});const stop=feed.subscribe({interval:'1m'},()=>{});await assert.rejects(feed.history({interval:'1m',from:0,to:10}),/451/);assert.equal(opened,0);stop();await assert.rejects(feed.history({interval:'2m'}),/Unsupported/);assert.throws(()=>feed.subscribe({interval:'2m'},()=>{}),/Unsupported/);
});
