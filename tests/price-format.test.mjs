import assert from 'node:assert/strict';
import test from 'node:test';
import {createDecimalPriceFormatter} from '../src/price-format.mjs';

test('price display matches en-US cents including signs, grouping and rounding boundaries',()=>{
  const format=createDecimalPriceFormatter();
  const reference=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const check=value=>assert.equal(format(value),reference.format(value),String(value));
  for(const value of [0,-0,1,-1,0.01,-0.01,0.005,-0.005,1.005,-1.005,2.675,
    999.99,1000,999999999.99,1e9,1e12,Number.MAX_VALUE,NaN,Infinity,-Infinity])check(value);
  let seed=2357;
  for(let i=0;i<4096;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const cents=(i%2?-1:1)*seed/100;
    check(cents);check(cents+0.005);check(cents/10037);
  }
});
