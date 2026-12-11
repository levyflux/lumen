import test from 'node:test';import assert from 'node:assert/strict';import {placeDrawingToolbar,placeDrawingFlyout} from '../src/drawing-ui-layout.mjs';
const bounds={left:0,right:500,top:8,bottom:400},selection={left:160,right:300,top:200,bottom:280};const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
test('compact toolbar is one 28px row above the complete selection bounds',()=>{const box=placeDrawingToolbar({bounds,selection,width:144});assert.equal(box.bottom-box.top,28);assert.equal(box.bottom,selection.top-6);assert.ok(box.left>=bounds.left&&box.right<=bounds.right);});
test('toolbar flips below when its preferred position hits last price, and fails closed if no safe space exists',()=>{const band={left:0,right:500,top:160,bottom:195},box=placeDrawingToolbar({bounds,selection,width:172,protectedRects:[band]});assert.ok(!intersects(box,band));assert.equal(box.top,selection.bottom+6);assert.equal(placeDrawingToolbar({bounds,selection,width:144,protectedRects:[bounds]}),null);});
test('toolbar stays inside a narrow/mobile plot and avoids the protected legend and price band',()=>{const area={left:0,right:210,top:8,bottom:320},legend={left:0,right:190,top:8,bottom:68},band={left:0,right:210,top:90,bottom:102},box=placeDrawingToolbar({bounds:area,selection:{left:20,right:130,top:18,bottom:50},width:172,protectedRects:[legend,band]});assert.ok(box);assert.ok(box.left>=area.left&&box.right<=area.right&&box.top>=area.top&&box.bottom<=area.bottom);assert.ok(!intersects(box,legend)&&!intersects(box,band));});
test('flyout attaches to the actual rail button right, shifts below a legend, and never clips or covers it',()=>{const parent={left:40,top:30},button={right:36,top:90},legend={left:0,right:250,top:0,bottom:70},box=placeDrawingFlyout({button,parent,width:220,height:120,bounds:{left:0,right:600,top:0,bottom:500},legends:[legend]});assert.equal(box.left+parent.left,button.right+4);assert.ok(box.top>=legend.bottom+4);assert.ok(!intersects(box,legend));assert.equal(placeDrawingFlyout({button,parent,width:700,height:120,bounds,legends:[]}),null);assert.equal(placeDrawingFlyout({button,parent,width:220,height:120,bounds,legends:[bounds]}),null);});

test('subpixel mobile projections keep the compact toolbar on the same safe CSS pixels',()=>{
 const place=top=>placeDrawingToolbar({bounds,selection:{...selection,top,bottom:360},width:144});
 const box=place(338);
 assert.equal(box.top,304);
 for(const top of [337.578125,338,337.578125])assert.deepEqual(place(top),box);
 assert.equal(place(342).top,box.top+4,'moving the selection still moves the toolbar');
});
