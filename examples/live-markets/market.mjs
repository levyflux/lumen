// The gateway keeps a two-hour UTC workspace. Checkpoints and events are saved together.
export const MIN = 60000, WINDOW = 120 * MIN;
export const minute = t => Math.floor(t / MIN) * MIN;
export const POOL = '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640';
export const SWAP = '0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67';
export const HEX32 = /^0x[0-9a-f]{64}$/i;
const address = /^0x[0-9a-f]{40}$/i;
const hex = value => '0x' + value.toString(16);
export function empty(){
  return {version:1, cursor:null, swaps:[], bars:[], ticks:[], contexts:[], settlements:[], gaps:[], lastCtx:0};
}
export function merge(rows, added, key, since, limit = Infinity){
  const map = new Map();
  for(const row of [...rows,...added]) if(row.time >= since) map.set(key(row),row);
  return [...map.values()].sort((a,b)=>a.time-b.time || (a.logIndex??a.tid??0)-(b.logIndex??b.tid??0)).slice(-limit);
}
export const tickKey = t => t.time + ':' + t.tid;
export function tick(t){
  if(t.coin !== 'ETH' || !['A','B'].includes(t.side) || !Number.isSafeInteger(t.tid) ||
     !Number.isSafeInteger(t.time) || !(+t.px>0) || !(+t.sz>0)) throw Error('Invalid ETH trade');
  return {time:t.time,tid:t.tid,side:t.side==='B'?'buy':'sell',price:+t.px,amount:+t.sz};
}
export function candle(b){
  const row = {time:b.t,open:+b.o,high:+b.h,low:+b.l,close:+b.c,volume:+b.v};
  if(b.s!=='ETH' || b.i!=='1m' || !Number.isSafeInteger(b.t) || minute(b.t)!==b.t ||
    !Object.values(row).every(Number.isFinite) || row.volume<0 || row.low<=0 ||
    row.low>Math.min(row.open,row.close) || row.high<Math.max(row.close,row.open)) throw Error('Invalid ETH candle');
  return row;
}
export function recordContext(state, ctx, at){
  if(!ctx || ctx.funding==null || !(+ctx.openInterest>0) || !Number.isFinite(+ctx.funding)) throw Error('Invalid ETH context');
  if(at < state.lastCtx) return;
  if(state.lastCtx && at-state.lastCtx>45000) recordGap(state,'持仓量与预估费率',state.lastCtx,at);
  state.lastCtx=at;
  state.contexts=merge(state.contexts,[{time:minute(at),observed:at,oi:+ctx.openInterest,funding:+ctx.funding*100}],r=>r.time,at-WINDOW);
}
export function recordGap(state,kind,from,to){
  if(from>=to)return;
  state.gaps=state.gaps.filter(g=>g.to>=to-WINDOW);
  if(!state.gaps.some(g=>g.kind===kind && g.from===from && g.to===to)) state.gaps.push({kind,from,to});
}
export function decode(log,receipt,time){
  if(log.removed || log.address?.toLowerCase()!==POOL || log.topics?.[0]!==SWAP || !HEX32.test(log.transactionHash) ||
     !/^0x[0-9a-f]{320}$/i.test(log.data) || !address.test(receipt?.from) ||
     receipt.transactionHash!==log.transactionHash || receipt.blockHash!==log.blockHash || receipt.status!=='0x1') throw Error('Inconsistent Ethereum receipt');
  const signed = start => BigInt.asIntN(256,BigInt('0x'+log.data.slice(start,start+64)));
  const quote=Number(signed(2))/1e6,base=Number(signed(66))/1e18;
  // A zero leg can occur in a valid dust swap, but provides no trade price.
  if(quote===0 || base===0)return null;
  if(quote*base>0)throw Error('Invalid swap legs');
  return {time,address:receipt.from.toLowerCase(),side:base<0?'buy':'sell',amount:Math.abs(base),price:Math.abs(quote/base),
    block:Number(log.blockNumber),logIndex:Number(log.logIndex),tx:log.transactionHash};
}
export function aggregate(swaps){
  const out=[];
  for(const t of swaps){
    let b=out.at(-1);
    if(!b || b.time!==minute(t.time)){b={time:minute(t.time),open:t.price,high:t.price,low:t.price,close:t.price,volume:0};out.push(b);}
    b.high=Math.max(b.high,t.price);b.low=Math.min(b.low,t.price);b.close=t.price;b.volume+=t.amount;
  }
  return out;
}
// Each scanned range is committed only after all receipts and its final header agree.
export async function scan(state, rpc, batch, now=Date.now()){
  if(await rpc('eth_chainId',[])!=='0x1')throw Error('Expected Ethereum mainnet');
  const head=Number(await rpc('eth_blockNumber',[]))-2;
  const header=n=>rpc('eth_getBlockByNumber',[hex(n),false]);
  const previous=state.cursor;
  if(previous && head<previous.height)throw Error('RPC behind cursor');
  const fork=previous && (await header(previous.height)).hash!==previous.hash;
  const start=previous&&!fork?previous.height+1:Math.max(0,head-(fork?600:119));
  if(start>head)return true;
  // Rebuild the visible window on a fork or after an extended gateway outage.
  const lo=Math.max(start,head-600),hi=Math.min(head,lo+119);
  const before=await header(hi);
  const logs=await rpc('eth_getLogs',[{address:POOL,topics:[SWAP],fromBlock:hex(lo),toBlock:hex(hi)}]);
  const hashes=[...new Set(logs.map(l=>l.transactionHash))];
  const missing=[...new Set(logs.filter(l=>!l.blockTimestamp).map(l=>l.blockNumber))];
  const [receipts,headers]=await Promise.all([
    batch(hashes.map(h=>['eth_getTransactionReceipt',[h]])),
    batch(missing.map(n=>['eth_getBlockByNumber',[n,false]]))
  ]);
  const byHash=new Map(hashes.map((h,i)=>[h,receipts[i]]));
  const byNumber=new Map(missing.map((n,i)=>[n,headers[i]]));
  const rows=logs.map(l=>{
    const b=byNumber.get(l.blockNumber);
    if(Number(l.blockNumber)<lo || Number(l.blockNumber)>hi || (b && b.hash!==l.blockHash)) throw Error('Block mismatch');
    const at=Number(l.blockTimestamp??b?.timestamp)*1000;
    if(!Number.isSafeInteger(at))throw Error('Missing block timestamp');
    return decode(l,byHash.get(l.transactionHash),at);
  });
  if(!HEX32.test(before.hash) || (await header(hi)).hash!==before.hash)throw Error('Chain changed during scan');
  state.swaps=merge(fork?[]:state.swaps,rows.filter(row=>row!==null),r=>r.tx+':'+r.logIndex,minute(now-WINDOW));
  state.cursor={height:hi,hash:before.hash,time:Number(before.timestamp)*1000};
  return hi===head;
}

export function olderTrades(ticks,before,tid,now=Date.now()){
  return ticks.filter(t=>t.time>=now-WINDOW && (t.time<before || (t.time===before && t.tid<tid))).slice(-100);
}
