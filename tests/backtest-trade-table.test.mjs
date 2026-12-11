import test from 'node:test';
import assert from 'node:assert/strict';
import {mountTradeTable} from '../src/backtest-trade-table.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';
const trades=count=>Array.from({length:count},(_,i)=>({side:'long',entryTime:i*60000,entryPrice:100,exitTime:(i+1)*60000,exitPrice:101,quantity:1,pnl:i,fees:0}));
for(const count of [0,4,18])test(`trade table has one header + ${count} actual trades without phantom spacer rows`,()=>{
 const {doc}=createCountingDOM([],countingContext),table=mountTradeTable(doc,trades(count));
 assert.equal(table.querySelectorAll('tr').length,count+1);
 assert.equal(table.querySelectorAll('[data-trade-row]').length,count);
 assert.equal(table.querySelectorAll('[data-trade-spacer]').length,0);
});
test('virtual scrolling marks only positive-height spacers as inaccessible and retains exact data-row identity',()=>{
 const {doc}=createCountingDOM([],countingContext),rows=trades(5000),selected=[],table=mountTradeTable(doc,rows,t=>selected.push(t));
 assert.equal(table.querySelectorAll('[data-trade-row]').length,18);
 assert.equal(table.querySelectorAll('[data-trade-spacer]').length,1);
 table.scrollTop=26000;table.onscroll();
 assert.equal(table.querySelectorAll('[data-trade-spacer]').length,2);
 for(const spacer of table.querySelectorAll('[data-trade-spacer]')){
  assert.equal(spacer.getAttribute('aria-hidden'),'true');
  assert.equal(spacer.getAttribute('data-trade-row'),null);
  assert.equal(typeof spacer.onclick,'undefined');
 }
 assert.equal(table.querySelectorAll('tr:not([aria-hidden="true"])').length,19);
 const first=table.querySelector('[data-trade-row]');first.onclick();assert.equal(selected[0],rows[996]);
});
