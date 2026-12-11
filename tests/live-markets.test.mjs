import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {empty,MIN,minute,POOL,SWAP,scan,aggregate,recordContext,tick,olderTrades} from '../examples/live-markets/market.mjs';
import {openJournal,reconcileTape,startGateway} from '../examples/live-markets/gateway.mjs';

const hash=n=>'0x'+n.toString(16).padStart(64,'0');
const word=v=>BigInt.asUintN(256,v).toString(16).padStart(64,'0');
const at=minute(Date.now());
function swap(n,fork=0){
  const tx=hash(n+fork*10000);
  const log={address:POOL,topics:[SWAP],data:'0x'+word(2000000000n)+word(-1000000000000000000n)+'0'.repeat(192),
    blockHash:hash(n+fork),blockNumber:'0x'+n.toString(16),logIndex:'0x2',transactionHash:tx,blockTimestamp:'0x'+(at/1000).toString(16)};
  return [log,{transactionHash:tx,blockHash:log.blockHash,status:'0x1',from:'0x'+'ac'.repeat(20)}];
}
test('receipt failure leaves checkpoint and data untouched; empty blocks advance; fork replaces orphaned events',async()=>{
  const state=empty();let height=500,fork=0,fail=true,logs=[swap(499)[0]];
  const rpc=async(m,p)=>{
    if(m==='eth_chainId')return '0x1';
    if(m==='eth_blockNumber')return '0x'+(height+2).toString(16);
    if(m==='eth_getLogs')return logs.filter(l=>Number(l.blockNumber)>=Number(p[0].fromBlock)&&Number(l.blockNumber)<=Number(p[0].toBlock));
    return {hash:hash(Number(p[0])+fork),timestamp:'0x'+(at/1000).toString(16)};
  };
  const batch=async calls=>calls.map(()=>fail?null:swap(fork?502:499,fork)[1]);
  await assert.rejects(scan(state,rpc,batch,at));assert.deepEqual(state,empty());
  fail=false;logs.push(logs[0]);await scan(state,rpc,batch,at);assert.equal(state.swaps.length,1);
  assert.deepEqual(aggregate(state.swaps),[{time:at,open:2000,close:2000,low:2000,high:2000,volume:1}]);
  assert.equal(state.swaps[0].side,'buy');
  height++;logs=[];await scan(state,rpc,batch,at);assert.equal(state.cursor.height,501);
  fork=1;height++;logs=[swap(502,1)[0]];
  while(!await scan(state,rpc,batch,at)){}
  assert.equal(state.cursor.height,502);assert.deepEqual(state.swaps.map(s=>s.tx),[swap(502,1)[0].transactionHash]);
});
function raw(time,tid){return {coin:'ETH',side:'B',sz:'1',px:'2000',time,tid};}
test('recent fills overlap idempotently; unprovable tape and OI intervals stay visible',()=>{
  const s=empty(),a=raw(at,1),b=raw(at,2),c=raw(at+10,3);
  reconcileTape(s,[a,b],null,at);reconcileTape(s,[c,b],tick(b),at+10);
  assert.deepEqual(s.ticks.map(t=>t.tid),[1,2,3]);assert.equal(s.gaps.length,0);assert.deepEqual(olderTrades(s.ticks,at,2,at).map(t=>t.tid),[1]);
  reconcileTape(s,[raw(at+10000,4)],tick(c),at+10000);assert.equal(s.gaps[0].from,c.time);
  recordContext(s,{funding:'0.00001',openInterest:'44'},at);
  recordContext(s,{funding:'-0.00001',openInterest:'45'},at+3*MIN);
  assert.deepEqual(s.contexts.map(c=>c.time),[at,at+3*MIN]);assert.equal(s.contexts.at(-1).funding,-.001);
  assert.equal(s.gaps.length,2);
});
test('socket reconnect resubscribes, repairs missed candles, actual funding and overlapping trades; restart retains observations',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'lumen-live-'));
  const journal=await openJournal(dir),sockets=[];
  const base=minute(Date.now())-MIN;
  const a=raw(base,1),b=raw(base+1,2),c=raw(base+2,3);
  let snapshot=[a], price='2000', infoCalls=0;
  const bar=()=>({s:'ETH',i:'1m',t:base,o:'2000',h:'2010',l:'1990',c:price,v:'2'});
  function connect(){
    const sock={send(m){this.sent.push(JSON.parse(m));},sent:[],close(){this.onclose?.();},readyState:1};sockets.push(sock);
    setTimeout(()=>sock.onopen(),0);return sock;
  }
  const wait=async fn=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,5));}assert.fail('gateway timed out');};
  const ctx={funding:'0.0000125',openInterest:'300'};
  const info=async q=>{
    if(q.type==='recentTrades')return snapshot;
    if(q.type==='candleSnapshot'){infoCalls++;return [bar()];}
    if(q.type==='fundingHistory')return [{coin:'ETH',time:base,fundingRate:'0.000003'}];
    return [{universe:[{name:'ETH'}]},[ctx]];
  };
  const feed=startGateway(journal,{rpc:async()=>{throw Error('injected chain outage');},batch:async()=>[],info,connect,retryMs:5});
  const emit=(s,ch,data)=>s.onmessage({data:JSON.stringify({channel:ch,data})});
  function subscribe(s,trades){emit(s,'trades',trades);emit(s,'activeAssetCtx',{coin:'ETH',ctx});emit(s,'candle',bar());}
  try{
    await wait(()=>sockets[0]?.sent.length===3 && feed.view().bars.length);
    subscribe(sockets[0],[a]);await wait(()=>feed.view().status.history==='已同步');
    snapshot=[a,b];price='2005';sockets[0].close();
    await wait(()=>sockets[1]?.sent.length===3);
    snapshot=[b,c];subscribe(sockets[1],[c]);await wait(()=>feed.view().ticks.length===3 && infoCalls>=3);
    assert.equal(feed.view().status.dex,'重试中');assert.equal(feed.view().status.perp,'已连接');
    assert.equal(feed.view().bars[0].close,2005);assert.ok(Math.abs(feed.view().settlements[0].value-0.0003)<1e-12);
    assert.equal(feed.view().gaps.length,0);
    assert.equal(feed.view().alertTicks.events.length,0,'bootstrap and reconnect replay never enter the live-alert channel');
    await wait(()=>feed.view().alertTicks.states.perp.ready);
    emit(sockets[1],'trades',[raw(Date.now()+1,4)]);
    assert.equal(feed.view().alertTicks.events.filter(e=>e.symbol==='perp').length,1,'a fresh post-recovery websocket fill enters the live-alert channel');
  }finally{await feed.close();}
  try{assert.deepEqual((await openJournal(dir)).state,journal.state);}finally{await rm(dir,{recursive:true,force:true});}
});
