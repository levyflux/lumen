import assert from 'node:assert/strict';
import test from 'node:test';
import {empty, POOL, SWAP, scan} from '../examples/live-markets/market.mjs';

const height=26603461, timestamp=1800000000, now=timestamp*1000;
const hex=n=>'0x'+n.toString(16);
const hash=n=>'0x'+n.toString(16).padStart(64,'0');
const dustTx='0xa38b6cc41bd960c8a8ac07d13715efc1690db3e626734e83964ab7fdc1c17cda';
const word=n=>BigInt.asUintN(256,BigInt(n)).toString(16).padStart(64,'0');
const buy=[2000000000n,-1000000000000000000n],sell=[-4000000000n,2000000000000000000n];

function fixture(legs){
  const state=empty();
  state.cursor={height:height-1,hash:hash(height-1),time:now-12000};
  const logs=legs.map(([quote,base],i)=>({
    address:POOL,topics:[SWAP],blockHash:hash(height),blockNumber:hex(height),logIndex:hex(i),
    transactionHash:quote===0&&base===4484?dustTx:hash(i+1),
    data:'0x'+word(quote)+word(base)+'0'.repeat(192)
  }));
  const receipts=logs.map(log=>({transactionHash:log.transactionHash,blockHash:log.blockHash,
    status:'0x1',from:'0x'+'ab'.repeat(20)}));
  const header=n=>({hash:hash(Number(n)),timestamp:hex(timestamp)});
  let headReads=0;
  const rpc=async(method,args)=>{
    if(method==='eth_chainId')return '0x1';
    if(method==='eth_blockNumber')return hex(height+2);
    if(method==='eth_getLogs')return logs;
    assert.equal(method,'eth_getBlockByNumber');
    if(Number(args[0])===height&&++headReads===2&&fixtureState.reorg)return header(height+1);
    return header(args[0]);
  };
  const batch=async calls=>calls.map(([method,[key]])=>{
    if(method==='eth_getTransactionReceipt')return receipts[logs.findIndex(log=>log.transactionHash===key)];
    assert.equal(method,'eth_getBlockByNumber');return header(key);
  });
  const fixtureState={state,logs,receipts,reorg:false,run:()=>scan(state,rpc,batch,now)};
  return fixtureState;
}

for(const [name,legs] of [['zero quote',[0,4484]],['zero base',[4484,0]]]){
  test(name+' emits no trade and commits the checked cursor',async()=>{
    const f=fixture([legs]);
    assert.equal(await f.run(),true);
    assert.deepEqual(f.state.swaps,[]);
    assert.deepEqual(f.state.cursor,{height,hash:hash(height),time:now});
  });
}

test('a dust event between a buy and sell preserves both priced trades',async()=>{
  const f=fixture([buy,[0,4484],sell]);
  assert.equal(await f.run(),true);
  assert.deepEqual(f.state.swaps.map(r=>[r.logIndex,r.side,r.price,r.amount]),[[0,'buy',2000,1],[2,'sell',2000,2]]);
});

for(const [name,change,error] of [
  ['changed final header',f=>f.reorg=true,/Chain changed during scan/],
  ['positive legs',f=>f.logs[1].data='0x'+word(1)+word(2)+'0'.repeat(192),/Invalid swap legs/],
  ['negative legs',f=>f.logs[1].data='0x'+word(-1)+word(-2)+'0'.repeat(192),/Invalid swap legs/],
  ['transaction hash',f=>f.receipts[1].transactionHash=hash(99),/Inconsistent Ethereum receipt/],
  ['receipt block hash',f=>f.receipts[1].blockHash=hash(99),/Inconsistent Ethereum receipt/],
  ['unsuccessful receipt',f=>f.receipts[1].status='0x0',/Inconsistent Ethereum receipt/],
  ['wrong pool',f=>f.logs[1].address=f.receipts[1].from,/Inconsistent Ethereum receipt/],
  ['log block hash',f=>f.logs[1].blockHash=f.receipts[1].blockHash=hash(99),/Block mismatch/]
]){
  test(name+' rejects the entire range including an earlier valid trade',async()=>{
    const f=fixture([buy,[0,4484]]);
    const before=structuredClone(f.state);
    change(f);
    await assert.rejects(f.run(),error);
    assert.deepEqual(f.state,before);
  });
}
