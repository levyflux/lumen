import test from 'node:test';
import assert from 'node:assert/strict';
import {placeHoverCard} from '../src/hover-card.mjs';
import {rectsOverlap} from '../src/marker-placement.mjs';
const bounds={left:0,right:600,top:0,bottom:400};
const legend={left:8,right:550,top:8,bottom:28,kind:'legend'};
test('hover preview anchors top-left below the legend and flips bottom-left away from an upper price',()=>{
 const top=placeHoverCard({width:200,height:100,bounds,latestY:300,protectedRects:[legend]});
 assert.equal(top.anchor,'top-left');assert.equal(top.box.left,8);assert.equal(top.box.top,36);
 const bottom=placeHoverCard({width:200,height:100,bounds,latestY:90,protectedRects:[legend,{left:0,right:600,top:84,bottom:96,kind:'last-price-band'}]});
 assert.equal(bottom.anchor,'bottom-left');assert.equal(bottom.box.bottom,392);
});
test('every registered kind can block a corner, without covering it or moving into the axis',()=>{
 for(const kind of ['last-price-band','price','recent-candle','legend','oi','funding','crosshair-price','crosshair-time','drawing','position-tp','position-sl','alert-line','alert-chip','hovered-marker']){
  const blocker={left:0,right:220,top:30,bottom:160,kind};
  const input={width:200,height:100,bounds,latestY:300,protectedRects:[legend,blocker]};
  const placed=placeHoverCard(input);assert.ok(placed);assert.equal(placed.anchor,kind==='legend'?'top-left':'bottom-left');
  assert.ok(input.protectedRects.every(rect=>!rectsOverlap(placed.box,rect,2)));assert.ok(placed.box.right<=bounds.right-8);assert.deepEqual(placeHoverCard(input),placed);
 }
});
test('a crowded or too-small pane suppresses the hover preview rather than covering protected information',()=>{
 assert.equal(placeHoverCard({width:200,height:100,bounds,protectedRects:[{...bounds,kind:'position-tp'}]}),null);
 assert.equal(placeHoverCard({width:300,height:100,bounds:{...bounds,right:300}}),null);
 assert.equal(placeHoverCard({width:200,height:500,bounds}),null);
});

test('the hovered portrait blocks its preferred corner while leaving the marker clickable',()=>{
 const portrait={left:8,right:32,top:292,bottom:316,kind:'hovered-marker'};
 const result=placeHoverCard({width:200,height:100,bounds,latestY:60,protectedRects:[legend,portrait]});
 assert.equal(result.anchor,'top-left');assert.ok(!rectsOverlap(result.box,portrait,2));
});
