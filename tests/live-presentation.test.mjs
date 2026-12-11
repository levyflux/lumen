import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../examples/live-markets/live.mjs',import.meta.url),'utf8');
const noteSource=source.slice(source.indexOf('function updateGapNote(){'),source.indexOf('\nfunction health(){'));
test('gap copy appears only for the relevant visible range and hides offline',()=>{
 const note={hidden:true};
 const context={net:true,prev:{gaps:[{kind:'永续逐笔成交',from:120,to:140}]},visibleRanges:[{from:100,to:200},{from:100,to:200}],mobileLayout:{matches:true},activeSegment:'spot',$:()=>note};
 const update=runInNewContext(noteSource+'\nupdateGapNote',context);
 update();assert.equal(note.hidden,true,'hidden perp gaps do not mark the spot segment');
 context.activeSegment='perp';update();assert.equal(note.hidden,false);
 context.visibleRanges[1]={from:150,to:250};update();assert.equal(note.hidden,true);
 context.mobileLayout.matches=false;context.visibleRanges[1]={from:100,to:200};update();assert.equal(note.hidden,false);
 context.net=false;update();assert.equal(note.hidden,true);
});
