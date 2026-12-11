import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkedTrades,validateCandleValues} from '../lib/sdk.mjs';
import {validateMetrics} from '../lib/market-metrics.mjs';
import {poolSnapshot,perpetualSnapshot} from '../examples/real-markets/adapters.mjs';

const snapshot=async name=>JSON.parse(await readFile(new URL('../examples/real-markets/data/'+name+'.json',import.meta.url)));
test('displayed swaps decode independently from their signed receipt log amounts',async()=>{
  const data=await snapshot('dex'),model=poolSnapshot(data);
  const candles=new Map(model.candles.map(bar=>[bar.time,bar]));
  assert.ok(data.swapCount>=model.trades.length && model.trades.length>0);
  for(const c of model.candles)validateCandleValues(c.time,c.open,c.high,c.low,c.close,c.volume);
  const unique=new Set();
  const trades=checkedTrades(model.trades);
  for(const [i,fill] of data.trades.entries()){
    const signed=word=>BigInt.asIntN(256,BigInt('0x'+word));
    const quote=signed(fill.data.slice(2,66)),base=signed(fill.data.slice(66,130));
    const trade=trades[i],qty=Math.abs(Number(base))/1e18,px=Math.abs(Number(quote))/1e6/qty;
    const bar=candles.get(Math.floor(trade.time/60000)*60000);
    assert.ok(bar && trade.price>=bar.low && trade.price<=bar.high);
    assert.equal(trade.side,base<0n?'buy':'sell');
    assert.ok(Math.abs(qty-trade.amount)<=qty*1e-14);
    assert.ok(Math.abs(px-trade.price)<=px*1e-14);
    assert.equal(trade.walletId,'ethereum:'+fill.address);
    assert.equal(trade.source.url,'https://etherscan.io/tx/'+fill.tx+'#eventlog');
    assert.ok(!unique.has(fill.tx+':'+fill.logIndex));unique.add(fill.tx+':'+fill.logIndex);
  }
  const fill=trades[0];
  for(const url of ['javascript:alert(1)','/relative','https://name:pass@example.com/']){
    assert.throws(()=>checkedTrades([{...fill,source:{url,label:'Proof'}}]),RangeError);
  }
});
test('perpetual panes use exact candle keys and leave unsettled hours empty',async()=>{
  const data=await snapshot('cex'),model=perpetualSnapshot(data);
  assert.deepEqual(model.initialPanes,['OI','FUNDING']);
  const metrics=validateMetrics(model.metrics),times=new Set(model.candles.map(c=>c.time));
  assert.equal(times.size,72);assert.equal(metrics.OI.unit,'BTC');assert.equal(metrics.FUNDING.unit,'%');
  for(const series of Object.values(metrics))for(const point of series.points)assert.ok(times.has(point.time));
  assert.ok(metrics.FUNDING.points.length>0 && metrics.FUNDING.points.length<times.size);
  for(const p of data.funding)assert.equal(Math.floor(p.settledAt/data.intervalMs)*data.intervalMs,p.time);
});
test('linked view compares ETH pool fills and ETH perpetuals within the same closed UTC window',async()=>{
  const data=await snapshot('pair'),perp=perpetualSnapshot(data.cex);
  assert.equal(data.cex.symbol,'ETHUSDT');
  assert.equal(perp.metrics.OI.unit,'ETH');
  assert.ok(data.dex.trades.length && data.cex.oi.length && data.cex.funding.length);
  for(const {time} of [...data.dex.trades,...data.dex.candles,...data.cex.candles,...data.cex.funding]){
    assert.ok(time>=data.start && time<data.endExclusive);
  }
  const opens=new Set(data.cex.candles.map(c=>c.time));
  assert.ok(data.dex.trades.every(t=>opens.has(Math.floor(t.time/300000)*300000)));
});
