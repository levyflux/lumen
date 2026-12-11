import test from 'node:test';import assert from 'node:assert/strict';
import {createIndicatorRunner} from '../src/indicator-registry.mjs';
// EXTERNAL published numeric example, not computed expectations:
// StockCharts ChartSchool, Moving Averages - Simple and Exponential,
// "Simple Moving Average Formulas" (accessed 2026-12-06).
// https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential
// Published seven closes 11..17 and SMA(5) outputs 13,14,15.
// Only SMA is certified by this fixture; this is not an EMA/RSI/TradingView vector.
const closes=[11,12,13,14,15,16,17],bars=Float64Array.from(closes.flatMap(c=>[c,c,c,c,1])),input={bars,length:7,time:i=>i*60000,volumeBasis:'base'};
test('SMA matches three published ChartSchool worked numeric values (absolute tolerance1e-12)',()=>{const r=createIndicatorRunner('SMA',{period:5});r.setData(input);const values=r.get().value;for(let i=0;i<4;i++)assert.ok(Number.isNaN(values[i]));[13,14,15].forEach((v,i)=>assert.ok(Math.abs(values[4+i]-v)<1e-12));});
test('published SMA example survives incremental replacement and return to original data',()=>{const r=createIndicatorRunner('SMA',{period:5});r.setData({...input,length:5});assert.equal(r.get().value[4],13);r.setData(input,5);assert.equal(r.get().value[6],15);const next=Float64Array.from(bars);next[6*5+3]=18;r.setData({...input,bars:next},6);assert.equal(r.get().value[6],15.2);r.setData(input,6);assert.equal(r.get().value[6],15);});
