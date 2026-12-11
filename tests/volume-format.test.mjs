import test from 'node:test';
import assert from 'node:assert/strict';
import {formatVolume} from '../src/volume-format.mjs';

test('amount formatting shares compact units and four-significant-digit small values',()=>{
 for(const [value,want] of [[0,'0'],[.020375,'0.02038'],[.00000123456,'0.000001235'],[1,'1.00'],[323.114,'323.11'],[1230,'1.23K'],[4500000,'4.5M'],[1e9,'1B'],[-.020375,'-0.02038'],[-1230,'-1.23K'],['1230','1.23K'],[NaN,'—'],[null,'—']])assert.equal(formatVolume(value),want,String(value));
});
