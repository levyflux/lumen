import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
const {chromium}=await installedPlaywright();

const root=new URL('../',import.meta.url);
const files=new Map(await Promise.all(['dist/index.html','lib/sdk.mjs','lib/market-metrics.mjs','src/indicator-registry.mjs','src/indicator-builtins.mjs','src/studies.js',...(await readdir(new URL('src/',root))).filter(n=>/^(study-core|indicator-extended|indicator-math|indicator-step-line|ichimoku-display|dense-series|legacy-studies)\.mjs$/.test(n)).map(n=>'src/'+n),'src/data-validation.mjs','src/chart-facade.mjs','lib/lumen.mjs','dist/direct.mjs',...(await readdir(new URL('dist/',root))).filter(n=>/^direct-(?!dev-).+\.mjs$/.test(n)).map(n=>'dist/'+n)].map(async name=>
  [name,await readFile(new URL(name,root))])));
const browser=await chromium.launch(testBrowserOptions());
try {
  for(const width of [1440,390]){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width,height:width===390?844:900},hasTouch:width===390});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://wallet.test/**',route=>{
      const path=new URL(route.request().url()).pathname.slice(1);
      if(!path)return route.fulfill({contentType:'text/html',body:`<!doctype html><style>*{margin:0}main{width:100vw}</style><main></main><script type="module">
        import {createChart} from './lib/sdk.mjs';
        window.chart=createChart(document.querySelector('main'),{url:'./dist/index.html',height:innerHeight,intervalMs:60000});
      </script>`});
      if(!files.has(path))return route.fulfill({status:404,body:''});
      return route.fulfill({contentType:/\.m?js$/.test(path)?'text/javascript':'text/html',body:files.get(path)});
    });
    await page.goto('http://wallet.test/');await page.waitForFunction(()=>!!window.chart);
    await page.evaluate(()=>{
      const start=Date.UTC(2026,2,1);
      const history=Array.from({length:180},(_,i)=>({
        time:start+i*60000,open:100,close:100.5,low:99,high:101,volume:90}));
      const time=history.at(-14).time;
      chart.setData(history,'WALLET/USD');
      chart.setTrades([
        {time:time+1,side:'buy',wallet:'A',price:100,amount:1},
        {time:time+2,side:'sell',wallet:'B',price:100.4,amount:2},
        {time:time+3,side:'buy',wallet:'C',price:100.25,amount:3}]);
    });
    const frame=page.frameLocator('iframe');
    const buy=frame.getByRole('button',{name:'买入 · 2 个关注钱包 · 2 笔成交',exact:true});
    const sell=frame.getByRole('button',{name:'卖出 · B',exact:true});
    await buy.waitFor();await sell.waitFor();
    const [b,s]=await Promise.all([buy.boundingBox(),sell.boundingBox()]);
    const size=width===390?22:24,slot=await frame.locator('#plot').evaluate(c=>c.lumenView.slotWidth);
    const normalBuy=await buy.getAttribute('data-placement')==='avatar',normalSell=await sell.getAttribute('data-placement')==='avatar';
    if(normalBuy){assert.equal(b.width,size);assert.equal(b.width,b.height);}
    if(normalSell){assert.equal(s.width,size);assert.equal(s.width,s.height);}
    assert.ok(Math.abs(Number(await buy.getAttribute('data-anchor-x'))-Number(await sell.getAttribute('data-anchor-x')))<=2*slot+2);
    assert.equal(await buy.locator('.trade-avatar').count(),1);
    if(normalBuy){assert.equal((await buy.locator('.trade-avatar').boundingBox()).width,size);assert.equal(await buy.locator('.trade-side-badge').textContent(),'B');assert.ok(await buy.locator('.trade-marker-more').isHidden());}
    if(normalBuy&&normalSell)assert(b.y>s.y+s.height,'buy and sell do not cover each other');
    const click=node=>width===390?node.tap():node.click();
    await click(buy);
    const details=frame.locator('#trade-detail');
    assert.equal(await details.locator('.trade-wallet').textContent(),'A');
    await click(details.getByRole('button',{name:'返回钱包列表'}));
    assert.equal(await details.locator('.wallet-member').count(),2);
    await click(details.locator('.wallet-member').filter({hasText:'A'}));
    assert.equal(await details.locator('.trade-wallet').textContent(),'A');
    await click(details.getByRole('button',{name:'返回钱包列表'}));
    await click(details.locator('.wallet-member').filter({hasText:'C'}));
    assert.equal(await details.locator('.trade-wallet').textContent(),'C');
    assert.equal(await details.locator('.trade-position').count(),0);
    assert.equal(await details.locator('.trade-time').getAttribute('datetime'),'2026-03-01T02:46:00.003Z');
    await click(details.getByRole('button',{name:'关闭成交详情'}));await click(sell);
    assert.equal(await details.locator('.trade-wallet').textContent(),'B');
    assert.equal(await details.locator('.trade-direction').textContent(),'卖出');
    await page.evaluate(()=>chart.setTrades([]));await buy.waitFor({state:'detached'});
    assert(await details.isHidden());assert.deepEqual(errors,[]);
    await page.close();
    console.log('Coincident buys/sells and grouped wallet details passed at '+width);
  }
}finally{await browser.close();}
