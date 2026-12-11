import {strict as assert} from 'node:assert';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
const {chromium}=await installedPlaywright();

const pageUrl = new URL('../dist/index.html', import.meta.url).href;
const browser = await chromium.launch(testBrowserOptions());
try {
  for (const [width,height] of [[1440,900],[1280,720],[390,844]]) {
    const page = await browser.newPage({locale:'zh-CN',viewport:{width,height},hasTouch:width<500});
    const errors=[];
    page.on('pageerror', error=>errors.push(error.message));
    const click = async (x,y) => width<500 ? page.touchscreen.tap(x,y) : page.mouse.click(x,y);
    const open = async name => {
      if(width<500){
        await page.getByRole('navigation',{name:'拇指工具栏'}).getByRole('button',{name:'绘图',exact:true}).tap();
        await page.getByRole('dialog',{name:'触摸绘图工具'}).getByRole('button',{name,exact:true}).tap();
      }else if(name==='平移'){
        await page.getByRole('navigation',{name:'画线工具栏'}).getByRole('button',{name,exact:true}).click();
      }else{
        await page.locator('#tool-groups').getByRole('button',{name:'线条',exact:true}).click();
        await page.getByRole('menu',{name:'线条'}).getByRole('menuitemradio',{name,exact:true}).click();
      }
      assert.equal(await page.locator('#tool').inputValue(),name);
    };
    await page.goto(pageUrl);
    await page.locator('#info time').waitFor();
    const touch=width<500 ? await page.context().newCDPSession(page) : null;
    async function drag(from,to){
      if(touch){
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from[0],y:from[1]}]});
        for(let step=1;step<=6;step++){
          const x=from[0]+(to[0]-from[0])*step/6,y=from[1]+(to[1]-from[1])*step/6;
          await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
        }
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        await page.mouse.move(...from);await page.mouse.down();
        await page.mouse.move(...to,{steps:6});await page.mouse.up();
      }
    }
    const plot=page.locator('#plot');
    const mid=(a,b)=>a.map((n,i)=>Math.round((n+b[i])/2));
    async function anchors(index){
      await page.waitForFunction(i=>document.querySelector('#plot').lumenView?.drawings[i]?.handles.length===2,index);
      return plot.evaluate((el,i)=>{
        const box=el.getBoundingClientRect();
        return el.lumenView.drawings[i].handles.map(h=>[Math.round(box.x+h.x),Math.round(box.y+h.y)]);
      },index);
    }
    const store=()=>page.evaluate(()=>{
      const key=Object.keys(localStorage).find(k=>k.startsWith('lumen.drawings.v1.')&&k.includes('"BTC",5'));
      return key ? JSON.parse(localStorage.getItem(key)) : [];
    });
    await open('趋势线');
    const box=await plot.boundingBox();
    const view=await plot.evaluate(el=>({top:el.lumenView.top,bottom:el.lumenView.bottom,width:el.lumenView.plotWidth}));
    const at=(x,y)=>[Math.round(box.x+view.width*x),Math.round(box.y+view.top+(view.bottom-view.top)*y)];
    for(const point of [at(.20,.36),at(.50,.46),at(.59,.62),at(.90,.74)])await click(...point);
    const two=await store();
    assert.equal(two.length,2);
    await open('平移');
    const [first,last]=await anchors(0),center=mid(first,last),target=[center[0]+28,center[1]+30];
    const secondCenter=mid(...await anchors(1));
    await click(...center);
    await page.locator('#drawing-selection').waitFor({state:'visible'});
    assert.equal(await page.locator('#drawing-kind').textContent(),'趋势线');
    if(width<500)await page.getByRole('button',{name:'删除所选标注'}).tap();
    else await page.keyboard.press('Delete');
    assert.deepEqual(await store(),[two[1]]);
    await plot.focus();await page.keyboard.press('Control+z');
    assert.deepEqual(await store(),two);
    await page.keyboard.press('Control+Shift+z');
    assert.deepEqual(await store(),[two[1]]);
    await page.keyboard.press('Control+z');
    await drag(center,target);
    const moved=await store();
    assert.notDeepEqual(moved[0][1],two[0][1]);assert.notDeepEqual(moved[0][2],two[0][2]);
    assert.deepEqual(moved[1],two[1]);
    await page.keyboard.press('Control+z');assert.deepEqual(await store(),two);
    await drag(first,[first[0]+27,first[1]-24]);
    const adjusted=await store();
    assert.notDeepEqual(adjusted[0][1],two[0][1]);assert.deepEqual(adjusted[0][2],two[0][2]);
    await page.locator('#market-pick').selectOption('1');
    await click(...secondCenter);assert(await page.locator('#drawing-selection').isHidden());
    await page.reload();
    await page.locator('#info time').waitFor();
    await click(...mid(...await anchors(1)));await page.locator('#drawing-selection').waitFor({state:'visible'});
    assert.deepEqual(await store(),adjusted);assert.deepEqual(errors,[]);
    await page.close();
    console.log('Draw, select, move, delete, undo/redo and reload passed at '+width+' × '+height);
  }
} finally {await browser.close();}
