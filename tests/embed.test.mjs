import test from 'node:test';
import assert from 'node:assert/strict';
import {createChartClass} from '../src/chart-facade.mjs';
import {createLumenElementClass,defineLumenElement} from '../lib/lumen-element.mjs';
class FakeChart extends EventTarget{
 constructor(container,options){super();this.container=container;this.options=options;this.element={};this.indicators={add:()=>1};this.plugins={use:()=>1};this.alerts={list:()=>[]};this.drawings={export:()=>({version:2,drawings:[]})};this.ready=Promise.resolve(this);this.calls=[];}
 setData(...a){this.calls.push(['setData',...a]);}update(v){this.calls.push(['update',v]);}setTrades(v){this.calls.push(['trades',v]);}setMetrics(v){this.calls.push(['metrics',v]);}setInterval(v){this.calls.push(['interval',v]);return Promise.resolve(this);}setTheme(v){this.calls.push(['theme',v]);}setDatafeed(...v){this.calls.push(['feed',...v]);return Promise.resolve(this);}screenshot(){return 'data:image/png;base64,AA==';}destroy(){this.stopped=(this.stopped||0)+1;}
}
class FakeElement extends EventTarget{
 constructor(){super();this.attrs=new Map([['id','fixture'],['symbol','CSV']]);this.ownerDocument={createElement:()=>({style:{}})};this.id='fixture';}
 getAttribute(name){return this.attrs.get(name)??null;}
 setAttribute(name,value){const old=this.getAttribute(name);this.attrs.set(name,String(value));this.attributeChangedCallback?.(name,old,String(value));}
 attachShadow(){return this.shadowRoot={replaceChildren(){}};}
}
test('Chart facade forwards methods and CustomEvents, ready resolves the facade and destroy is idempotent',async()=>{
 let raw;const Chart=createChartClass((el,opts)=>raw=new FakeChart(el,opts)),chart=new Chart({},{}),events=[];
 chart.addEventListener('bar',e=>events.push(e.detail));raw.dispatchEvent(new CustomEvent('bar',{detail:{bar:{close:3}}}));assert.equal(events.length,1);
 assert.equal(await chart.ready,chart);chart.setData([]);chart.update({close:4});assert.equal(await chart.setInterval('5m'),chart);chart.setTheme('light');assert.equal(chart.screenshot(),'data:image/png;base64,AA==');assert.equal(chart.plugins,raw.plugins);assert.equal(chart.alerts,raw.alerts);assert.deepEqual(chart.drawings.export(),{version:2,drawings:[]});chart.destroy();chart.destroy();raw.dispatchEvent(new CustomEvent('bar',{detail:{}}));assert.equal(events.length,1);assert.equal(raw.stopped,1);
});
test('custom element registration is idempotent and connection owns its chart lifecycle',async()=>{
 const registered=new Map(),registry={get:k=>registered.get(k),define:(k,v)=>registered.set(k,v)};
 const first=defineLumenElement(registry,FakeElement);assert.equal(defineLumenElement(registry,FakeElement),first);assert.equal(registered.size,1);
 const Element=createLumenElementClass(FakeElement,FakeChart),el=new Element();el.history={from:0,to:100,limit:20};el.connectedCallback();await el.ready;const chart=el.chart;
 assert.equal(chart.options.label,'CSV');assert.equal(chart.options.history,el.history);assert.equal(el._mount.style.height,'480px');el.connectedCallback();assert.equal(el.chart,chart);
 let ready=0;el.addEventListener('ready',()=>ready++);chart.dispatchEvent(new CustomEvent('ready',{detail:{count:2}}));assert.equal(ready,1);
 el.setTheme('light');await el.setInterval('5m');el.setAttribute('height','420');el.datafeed='csv';await el.ready;assert.equal(el._mount.style.height,'420px');assert.ok(chart.calls.some(c=>c[0]==='theme'&&c[1]==='light'));assert.ok(chart.calls.some(c=>c[0]==='interval'&&c[1]==='5m'));assert.equal(chart.calls.at(-1)[0],'feed');
 el.disconnectedCallback();assert.equal(chart.stopped,1);chart.dispatchEvent(new CustomEvent('ready',{detail:{}}));assert.equal(ready,1);assert.throws(()=>el.setData([]),/Connect/);el.connectedCallback();assert.notEqual(el.chart,chart);el.destroy();
});
test('an invalid custom-element height reports an error without leaking a chart',async()=>{
 const Element=createLumenElementClass(FakeElement,FakeChart),el=new Element(),errors=[];el.setAttribute('height','0');el.addEventListener('error',e=>errors.push(e.detail.message));el.connectedCallback();await assert.rejects(el.ready,/positive CSS height/);assert.equal(el.chart,null);assert.equal(errors.length,1);el.destroy();
});

test('a feed assigned before custom-element upgrade continues through the live setter',async()=>{
 class PreUpgrade extends FakeElement{constructor(){super();Object.defineProperty(this,'datafeed',{configurable:true,writable:true,value:'initial-feed'});}}
 const Element=createLumenElementClass(PreUpgrade,FakeChart),el=new Element();el.connectedCallback();await el.ready;assert.equal(el.chart.options.datafeed,'initial-feed');assert.equal(Object.hasOwn(el,'datafeed'),false);el.datafeed='changed-feed';await el.ready;assert.deepEqual(el.chart.calls.at(-1),['feed','changed-feed']);el.destroy();
});
