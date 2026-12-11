import test from 'node:test';
import {poolSnapshot} from '../examples/real-markets/adapters.mjs';
import assert from 'node:assert/strict';
import {stackWalletEvents,summarizeWalletEvent,createWalletVisibility,applyMarkerPlacementState} from '../src/wallet-events.mjs';
import {placeMarkers,rectsOverlap} from '../src/marker-placement.mjs';
const fill=(id,key,side='buy')=>({wallet:'名称 '+id,walletId:'ethereum:'+id,time:60000+key,key,side,price:100+key,quantity:'2',source:{url:'https://etherscan.io/tx/'+key,label:'Log '+key}});
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
test('only the same wallet/side/candle merges; each side stacks three wallets plus the real remainder',()=>{
 const a=fill('a',1),b=fill('a',2),c=fill('b',3),d=fill('c',4),e=fill('d',5),f=fill('e',6),sold=fill('a',7,'sell');
 const input=[{time:60000,bar:0,side:'buy',trades:[a,b,c,d,e,f]},{time:60000,bar:0,side:'sell',trades:[sold]},{time:120000,bar:1,side:'buy',trades:[a]}];
 const rows=stackWalletEvents(input),buy=rows.filter(r=>r.stackKey==='60000:buy');
 assert.equal(buy.length,4);assert.equal(buy[0].trades.length,2);assert.equal(buy[0].primary,true);
 assert.deepEqual(buy.slice(0,3).map(r=>r.rank),[0,1,2]);assert.equal(buy[3].remaining,2);assert.equal(buy[3].overflow,true);
 assert.deepEqual(buy[3].trades,[e,f]);assert.equal(rows.find(r=>r.side==='sell').trades[0],sold);
 assert.equal(rows.at(-1).trades.length,1);assert.equal(buy[0].trades[0].source,a.source,'original receipt identity survives display grouping');
 assert.deepEqual(stackWalletEvents(input),rows,'stable deterministic keys and order');assert.equal(input[0].trades.length,6);
});
test('hover summaries use actual total amount and weighted execution price, never fabricated totals',()=>{
 const trades=[{...fill('a',1),quantity:'2',price:100},{...fill('a',2),quantity:'1',price:106}];
 assert.deepEqual(summarizeWalletEvent(trades),{count:2,amount:3,price:102,time:60002});
 assert.equal(summarizeWalletEvent([{...trades[0],quantity:null}]).amount,null);
});
test('address hide and buy/sell filters persist per card, restore cleanly, and leave original fills untouched',()=>{
 const s=storage(),a=fill('0xABC',1),b=fill('0xDEF',2,'sell'),view=createWalletVisibility('spot',s);
 view.hide(a);assert.equal(view.allows(a),false);assert.equal(view.allows({...a,walletId:'ethereum:0xabc',wallet:'改名'}),false);
 const restored=createWalletVisibility('spot',s);assert.equal(restored.hidden.length,1);assert.equal(restored.allows(a),false);
 assert.equal(createWalletVisibility('perp',s).allows(a),true,'card preferences are independent');
 restored.restore(restored.hidden[0].key);restored.setMode('buy');assert.equal(restored.allows(a),true);assert.equal(restored.allows(b),false);
 assert.equal(createWalletVisibility('spot',s).mode,'buy');assert.equal(restored.setMode('invented-category'),false);
 restored.setMode('sell');assert.equal(restored.allows(b),true);assert.equal(restored.allows(a),false);
 assert.equal(a.walletId,'ethereum:0xABC');
 const snapshot=restored.hidden;snapshot.push({key:'bad'});assert.equal(restored.hidden.length,0);
 s.setItem('bad','{"version":99,"hidden":[{"key":"id:ethereum:0xabc","label":"a"}]}');assert.equal(createWalletVisibility('bad',s).allows(a),true);
 const unavailable={getItem(){throw Error('private');},setItem(){throw Error('private');}};assert.doesNotThrow(()=>createWalletVisibility('private',unavailable).hide(a));
});
test('24px portraits stack 2px apart, badges stay inside, stems <=14px and safe fans stay within one slot',()=>{
 const markers=[0,1,2].map(rank=>({key:rank,x:150,wickY:100,tradeY:80,side:'buy',size:24,stackIndex:rank,pillWidth:0}));
 const options={bounds:{left:0,top:0,right:300,bottom:300},edgeBounds:{left:0,top:304,right:300,bottom:330},protectedRects:[],slotWidth:12};
 const result=placeMarkers(markers,options);assert.ok(result.every(r=>r.mode==='avatar'));
 assert.equal(result[1].face.top-result[0].face.bottom,2);assert.equal(result[2].face.top-result[1].face.bottom,2);
 for(const row of result){assert.equal(row.face.right-row.face.left,24);assert.ok(row.badge.left>=row.face.left&&row.badge.bottom<=row.face.bottom);assert.ok(Math.hypot(row.stem.toX-row.stem.x,row.stem.to-row.stem.from)<=14+1e-9);}
 const fan=placeMarkers(markers.map(m=>({...m,preferredNudge:m.key===1?-12:m.key===2?12:0})),options);
 assert.equal(fan[1].x,138);assert.equal(fan[2].x,162);
 const blockers=[{left:0,top:90,right:300,bottom:180}];
 const protectedResult=placeMarkers(markers,{...options,protectedRects:blockers});
 for(const row of protectedResult)if(!row.hidden)assert.ok(blockers.every(r=>!rectsOverlap(row.box,r)));
});

test('existing wallet nicknames pass through the display adapter, with short-address fallback',()=>{
 const base={time:60000,address:'0xabcdef1234567890',side:'buy',price:100,amount:2,tx:'0x123',logIndex:7};
 const rows=poolSnapshot({trades:[{...base,nickname:'  已有昵称  '},base]}).trades;
 assert.equal(rows[0].wallet,'已有昵称');assert.equal(rows[1].wallet,'0xabcd…7890');assert.equal(rows[0].source.url,'https://etherscan.io/tx/0x123#eventlog');assert.equal(rows[0].amount,2);
});

test('large merged candle fallback counts reserve their actual text width',()=>{
 const result=placeMarkers([{key:'many',x:150,wickY:80,side:'sell',size:24,pillWidth:0,edgeWidth:38}],{bounds:{left:0,top:0,right:300,bottom:160},edgeBounds:{left:0,top:164,right:300,bottom:190},protectedRects:[{left:0,top:0,right:300,bottom:160}],slotWidth:8})[0];
 assert.equal(result.mode,'edge');assert.ok(result.box.right-result.box.left>=38);
});

test('suppressed marker nodes lose stale avatar placement metadata and reappear with the current mode',()=>{
 const button={hidden:false,dataset:{placement:'avatar',anchorX:'123'}};
 assert.equal(applyMarkerPlacementState(button,{hidden:true,mode:'edge'}),false);assert.equal(button.hidden,true);assert.equal(button.dataset.placement,undefined);assert.equal(button.dataset.anchorX,undefined);
 assert.equal(applyMarkerPlacementState(button,{mode:'edge'}),true);assert.equal(button.hidden,false);assert.equal(button.dataset.placement,'edge');
 applyMarkerPlacementState(button,{mode:'avatar'});assert.equal(button.dataset.placement,'avatar');
});
