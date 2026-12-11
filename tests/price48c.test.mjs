import test from 'node:test';
import assert from 'node:assert/strict';
import {priceFormatter} from '../src/price-format.mjs';

test('price labels match en-US on decimal half steps, adjacent doubles, grouping and fallback',()=>{
  const values=[0,-0,.5,9.995,1.005,2.675,999.5,1234.00001,Number.MIN_VALUE,1e-7,
    1e15,1e16,1000000000000000128,1e20,1e21,NaN,Infinity];
  const bits=new DataView(new ArrayBuffer(8));
  for(let digits=0;digits<=8;digits++){
    for(const n of [0,99,31234567,999999999]){
      bits.setFloat64(0,(n+.5)/10**digits);
      const center=bits.getBigUint64(0);
      for(const delta of [-1n,0n,1n]){
        bits.setBigUint64(0,center+delta);
        values.push(bits.getFloat64(0));
      }
    }
  }
  for(let digits=0;digits<=9;digits++){
    const expected=new Intl.NumberFormat('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
    const actual=priceFormatter(digits);
    for(const value of values)for(const signed of [value,-value]){
      assert.equal(actual.format(signed),expected.format(signed),String(signed)+' at '+digits);
    }
  }
  assert.throws(()=>priceFormatter(-1),RangeError);
});

test('ordinary axis prices do not initialize ICU; exceptional values reuse one native formatter',async()=>{
  const {priceFormatter:fresh}=await import('../src/price-format.mjs?cold-start');
  const Native=Intl.NumberFormat;
  let calls=0;
  Intl.NumberFormat=new Proxy(Native,{construct(target,args){calls++;return new target(...args);}});
  try{
    for(let d=0;d<=8;d++)fresh(d).format(1234.12345);
    assert.equal(calls,0);
    assert.equal(fresh(2).format(Infinity),'∞');
    assert.equal(fresh(2).format(NaN),'NaN');
    assert.equal(calls,1);
  }finally{Intl.NumberFormat=Native;}
});
