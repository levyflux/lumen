import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const src=readFileSync(new URL('../src/presentation.js',import.meta.url),'utf8');
const mount=runInNewContext(src+'\nmountCandleReadout');
function surface(){
 let creations=0;
 const document={
   createElement(tag){creations++;return new Element(tag);}
 };
 class Element{
  constructor(tag){this.tag=tag;this.ownerDocument=document;this.children=[];this.hidden=false;this.className='';this.parentNode=null;}
  get firstChild(){return this.children[0];}
  get lastChild(){return this.children.at(-1);}
  get textContent(){return this.children.map(child=>child.nodeType===3?child.data:child.textContent).join('');}
  set textContent(value){this.replaceChildren(value);}
  append(...values){
   for(const value of values){
    const node=typeof value==='string'?{nodeType:3,data:value}:value;
    this.children.push(node);node.parentNode=this;
   }
  }
  replaceChildren(...values){
   for(const item of this.children)item.parentNode=null;
   this.children=[];
   this.append(...values);
  }
 }
 return {root:new Element('div'),created:()=>creations};
}

test('reuses OHLC and time nodes while values and direction change',()=>{
 const {root,created}=surface();
 const update=mount(root);
 update(['100.00','115.00','98.00','110.00'],'+10.00%','12-02 08:00:00 UTC','rise');
 const nodes=root.children.slice(), valueNode=nodes[1].lastChild.firstChild, timeNode=nodes[5].firstChild;
 const mountCost=created();
 update(['100.00','118.00','98.00','99.00'],'-1.00%','12-02 08:00:00 UTC','fall');
 assert(root.children.every((item,i)=>item===nodes[i]));
 assert.equal(nodes[1].lastChild.firstChild,valueNode);
 assert.equal(nodes[5].firstChild,timeNode);
 assert.equal(valueNode.data,'118.00');
 assert.equal(root.className,'fall');
 assert.equal(created(),mountCost);
});

test('restores retained nodes after empty data and suppresses invalid change',()=>{
 const {root,created}=surface();
 const update=mount(root);
 update(['0.00','10.00','0.00','4.00'],null,'12-02 08:00:00 UTC','rise');
 const pct=root.children[4],timestamp=root.children[5],before=created();
 assert.equal(pct.hidden,true);
 root.textContent='暂无行情';
 update(['4.00','10.00','4.00','4.50'],'+12.50%','12-02 08:05:00 UTC','rise');
 assert.equal(root.children[5],timestamp);
 assert.equal(root.children[4],pct);
 assert.equal(pct.hidden,false);
 assert.equal(pct.textContent,'本根 +12.50%');
 assert.equal(timestamp.textContent,'12-02 08:05:00 UTC');
 assert.equal(created(),before);
});

test('floating legend uses terse OHLC without a repeated change caption',()=>{
 const {root}=surface();
 const update=mount(root,{terse:true});
 update(['1603.20','1606.00','1602.80','1605.17'],'+0.21%','12-02 08:00:00 UTC','rise');
 assert.equal(root.children.slice(0,5).map(n=>n.textContent).join('  '),'O 1603.20  H 1606.00  L 1602.80  C 1605.17  +0.21%');
 assert.equal(root.children[3].lastChild.textContent,'1605.17');
});
