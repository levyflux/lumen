import test from 'node:test';
import assert from 'node:assert/strict';
import {drawIndicator,indicatorExtent,indicatorInk} from '../src/indicator-renderer.mjs';
const def={id:'test',inputs:[],outputs:[{key:'upper',color:'accent',style:'band'},{key:'lower',color:'accent',style:'line'},{key:'amount',color:'up',style:'histogram'}]};
test('band fills only matching finite spans, histogram uses zero, pane bounds clip rendering',()=>{
 const events=[],pen={save(){},restore(){},beginPath(){},rect(...r){events.push(['clipRect',...r]);},clip(){},moveTo(...p){events.push(['M',...p]);},lineTo(...p){events.push(['L',...p]);},closePath(){},fill(){events.push(['fill',this.globalAlpha]);},stroke(){},fillRect(...r){events.push(['bar',...r]);}};
 drawIndicator(pen,def,{upper:[3,4,NaN,6],lower:[1,2,NaN,4],amount:[2,-2,NaN,1]},{start:0,end:4,x:i=>i*10,y:v=>50-v,top:10,bottom:70,width:80,step:10,color:key=>key==='accent'?'#7CC4FF':'#58C995'});
 assert.deepEqual(events[0],['clipRect',0,10,80,60]);assert.equal(events.filter(e=>e[0]==='fill').length,2);assert.ok(events.filter(e=>e[0]==='fill').every(e=>e[1]===.1));
 assert.deepEqual(events.filter(e=>e[0]==='bar'),[['bar',-3,48,6,2],['bar',7,50,6,2],['bar',27,49,6,1]]);
 assert.ok(!events.some(e=>e[0]==='L'&&e[1]===20),'missing sample breaks the band and lines');
});
test('custom pane extent honors fixed range, zero baseline, no-values, and color parameters',()=>{
 assert.deepEqual(indicatorExtent({...def,range:{min:0,max:100}},{upper:[4]},0,1),{min:0,max:100});
 const range=indicatorExtent(def,{upper:[3,4],lower:[1,2],amount:[2,-2]},0,2);assert.ok(range.min<-2&&range.max>4);
 assert.equal(indicatorExtent({outputs:[{key:'x',style:'line'}]},{x:[NaN]},0,1),null);
 assert.equal(indicatorExtent(def,{upper:[NaN],lower:[NaN],amount:[NaN]},0,1),null);
 assert.equal(indicatorInk({inputs:[{key:'ink',type:'color'}]},{color:'ink'},{ink:'#abcdef'},()=>''),'#abcdef');
});
