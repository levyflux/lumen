import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studies as compute} from '../src/studies.js';

test('linear candles preserve Wilder RSI, ATR, moving average and MACD',()=>{
  const data=Array.from({length:80},(_,i)=>[100+i,101+i,99+i,100+i,2]).flat();
  const result=compute(data,80);
  for(const [name,value] of Object.entries({SMA:169.5,EMA:169.5,RSI:100,ATR:2,MACD:7,OBV:158}))assert.equal(result[name][0].at(-1),value);
  assert.equal(result.MACD[2].at(-1),0);
});
