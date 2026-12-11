import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutJSON,readLayout} from '../src/layout-schema.mjs';
import {normalizeShape,createDrawingBook} from '../src/drawings.mjs';
import {exportWatchlist,parseWatchlist} from '../src/watchlist-io.mjs';

const shape=['趋势线',[0,100],[60000,110],null,{color:'accent',style:'solid',width:2}];
const snapshot={version:3,drawings:[shape]};
const reversed=value=>Array.isArray(value)?value.map(reversed):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).reverse().map(([k,v])=>[k,reversed(v)])):value;

test('layout export remains byte-identical when a live range is appended after drawings',()=>{
 const state=readLayout({version:1,layout:1,cells:[{symbol:'ETH',interval:'1m'}]});
 state.cells[0].drawings={ETH:snapshot};
 state.cells[0].range={to:60000,from:0};
 const text=layoutJSON(state);
 assert.equal(layoutJSON(readLayout(text)),text);
 assert.deepEqual(Object.keys(JSON.parse(text).cells[0]),['symbol','interval','range','group','drawings']);
});
test('layout schema order and free symbol maps are independent of hostile input key order',()=>{
 const state=readLayout({version:1,layout:1,cells:[{symbol:'ETH',interval:'1m'}]});
 state.cells[0].drawings={SOL:snapshot,ETH:snapshot,BTC:snapshot};
 state.cells[0].range={from:0,to:60000};
 const text=layoutJSON(state),different=reversed(state);
 different.cells[0].unknown='drop';
 different.sync.constructor='drop';
 different.grid.__proto__={polluted:true};
 assert.equal(layoutJSON(different),text);
 assert.deepEqual(Object.keys(JSON.parse(text).cells[0].drawings),['BTC','ETH','SOL']);
 assert.equal(layoutJSON(readLayout(JSON.stringify(reversed(JSON.parse(text))))),text);
 assert.equal({}.polluted,undefined);
 const hostile=JSON.parse(text);hostile.cells[0].drawings=JSON.parse('{"constructor":{"version":3,"drawings":[]}}');
 assert.throws(()=>readLayout(JSON.stringify(hostile)),/Unsafe/);
});
test('drawing normalization and book export/persistence use stable nested object key order',()=>{
 const position=['多头仓位',[0,100],[60000,100],{tp:120,sl:90,account:10000,risk:1},{color:'accent',style:'solid',width:2}];
 assert.equal(JSON.stringify(normalizeShape(position)),JSON.stringify(normalizeShape(reversed(position))));
 const book=createDrawingBook();book.open(['symbol','ETH'],false);book.replace([position,shape]);
 const text=JSON.stringify({version:3,drawings:book.rows});
 book.replace(reversed(book.rows));
 assert.equal(JSON.stringify({version:3,drawings:book.rows}),text);
});
test('watchlist JSON/CSV/TXT already use explicit schema order and preserve user item order',()=>{
 const rows=[{symbol:'ETH',section:'Group'},{symbol:'BTC',section:'Group'}];
 for(const format of ['json','csv','txt']){
  const text=exportWatchlist(rows,{format});
  assert.equal(exportWatchlist(reversed(rows),{format}),text);
  assert.equal(exportWatchlist(parseWatchlist(text,{format}).entries,{format}),text);
 }
});
