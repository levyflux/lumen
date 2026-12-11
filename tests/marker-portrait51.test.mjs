import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';

test('an edge marker defers its portrait until a visible placement and reuses the image',async()=>{
 const meta=JSON.parse(await readFile(new URL('../dist/.build/bundle-metafile.json',import.meta.url)));
 const entry=source=>new URL('../'+Object.keys(meta.outputs).find(file=>meta.outputs[file].entryPoint===source),import.meta.url);
 const {createTradeLayer}=await import(entry('src/markers.js'));
 const {doc,node}=createCountingDOM([],countingContext);
 const layer=createTradeLayer(node('trade-layer'),node('trade-detail'));
 let images=0;
 doc.defaultView.Image=class {constructor(){images++;return doc.createElement('img');}};
 layer.setTrades([{time:60000,wallet:'Alice',side:'buy',price:10,amount:1,avatar:'https://example.test/portrait.png'}]);
 const view={start:0,end:3,count:3,barTime:i=>60000*i,timeIndex:t=>t/60000,
   x:i=>100+30*i,y:()=>100,width:300,top:0,bottom:220,intervalMs:60000,enabled:true,
   edgeBounds:{left:0,right:300,top:220,bottom:250}};
 const blocked={...view,candleRects:[{left:0,right:300,top:0,bottom:220}]};
 const settle=async()=>{await import(entry('src/avatar-image.mjs'));await new Promise(resolve=>setImmediate(resolve));};
 layer.render(blocked);
 assert.equal(layer.placements()[0].mode,'edge');
 await settle();assert.equal(images,0);
 layer.render(view);
 layer.render(blocked);
 await settle();assert.equal(images,0,'an obsolete visible placement must not start loading');
 layer.render(view);
 assert.equal(layer.placements()[0].mode,'avatar');
 await settle();assert.equal(images,1);
 layer.render(blocked);layer.render(view);
 await settle();assert.equal(images,1);
});
