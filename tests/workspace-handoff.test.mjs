import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createUIRectCache} from '../src/render-cache.mjs';
import {mountLayout} from '../src/layout.mjs';
import {createCountingDOM} from '../tools/dom-count.mjs';
import {countingContext} from '../tools/draw-count.mjs';

test('post-paint parallel imports cover exactly the cold internal workspace dependencies',async()=>{
  const {outputs}=JSON.parse(await readFile(new URL('../dist/.build/bundle-metafile.json',import.meta.url)));
  function closure(file,seen=new Set()){
    if(!seen.has(file)){
      seen.add(file);
      for(const link of outputs[file].imports){
        if(!link.external&&link.kind==='import-statement')closure(link.path,seen);
      }
    }
    return seen;
  }
  const entry='dist/direct.mjs',workspace=Object.keys(outputs).find(key=>outputs[key].entryPoint==='post-paint:workspace');
  const eager=closure(entry),cold=[...closure(workspace)].filter(f=>f!==workspace&&!eager.has(f));
  const source=await readFile(new URL('../dist/direct.mjs',import.meta.url),'utf8');
  const footer=source.slice(source.lastIndexOf('function importWorkspaceDependencies()'));
  const imports=[...footer.matchAll(/import\("([^"]+)"\)/g)].map(match=>match[1]);
  assert.deepEqual(imports.sort(),cold.map(file=>file.replace(/^dist\//,'./')).sort());
  for(const file of closure(workspace))assert.ok(!Object.hasOwn(outputs[file].inputs,'src/marker-placement.mjs'));
});

test('restored weights size the initial charts and observer refreshes preserve header options',async()=>{
  const {doc}=createCountingDOM([],countingContext);
  const win=doc.defaultView;win.CustomEvent=CustomEvent;win.innerHeight=900;
  win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  const container=doc.createElement('div');doc.body.append(container);
  let writes=0;const storage={
    getItem:()=>JSON.stringify({version:2,layout:2,weights:{rows:[1],cols:[.7,.3]},cells:[{symbol:'A',interval:'1m'}]}),
    setItem(){writes++;}
  };
  const info={symbol:'A',priceScale:100,intervals:['1m','5m']};
  const feed={info:()=>info,history:async()=>[],subscribe:()=>()=>{}};
  const widths=[];
  class Chart extends EventTarget{
    constructor(){super();this.info=info;this.interval='1m';this.drawings={export:()=>({version:3,drawings:[]}),subscribe:()=>()=>{}};}
    get ready(){widths.push(container.querySelector('.lumen-layout-grid').style.gridTemplateColumns);return Promise.resolve(this);}
    destroy(){}
  }
  const layout=await mountLayout(container,{Chart,feeds:{A:feed},storage});
  try{
    assert.deepEqual(widths,Array(2).fill('minmax(0,0.7fr) minmax(0,0.3fr)'));
    assert.equal(writes,1);
    const selects=container.querySelector('.lumen-layout-cell').querySelectorAll('select');
    const pair=selects[0].children[0],interval=selects[1].children[1];
    await layout.refreshVisibility();
    assert.equal(selects[0].children[0],pair);
    assert.equal(selects[1].children[1],interval);
  }finally{layout.destroy();}
});

test('initial resize delivery reuses measured UI rectangles and an actual resize invalidates them',()=>{
  let deliver,changes=0,width=800;
  const win={addEventListener(){},removeEventListener(){},
    MutationObserver:class{observe(){}disconnect(){}},
    ResizeObserver:class{constructor(fn){deliver=fn;}observe(){}disconnect(){}}
  };
  const canvas={ownerDocument:{defaultView:win},getBoundingClientRect:()=>({width,height:500,left:0,top:0})};
  const cache=createUIRectCache({root:{querySelectorAll:()=>[]},canvas,selector:'button',onChange:()=>changes++});
  const first=cache.read();deliver([{contentRect:{width,height:500}}]);
  assert.equal(changes,0);assert.equal(cache.read(),first);
  width=600;deliver([{contentRect:{width,height:500}}]);assert.equal(changes,1);
  assert.notEqual(cache.read(),first);cache.destroy();
});
