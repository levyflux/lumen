import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {installedPlaywright,testBrowserOptions} from '../tools/playwright-installed.mjs';
const {chromium}=await installedPlaywright();

const root=resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url)));
const origin='http://wallet-list.test';
const files=new Map(await Promise.all(['dist/index.html','lib/sdk.mjs','lib/market-metrics.mjs','src/indicator-registry.mjs','src/indicator-builtins.mjs','src/studies.js',...(await readdir(resolve(root,'src'))).filter(n=>/^(study-core|indicator-extended|indicator-math|indicator-step-line|ichimoku-display|dense-series|legacy-studies)\.mjs$/.test(n)).map(n=>'src/'+n),'src/data-validation.mjs','src/chart-facade.mjs','lib/lumen.mjs','dist/direct.mjs',...(await readdir(resolve(root,'dist'))).filter(n=>/^direct-(?!dev-).+\.mjs$/.test(n)).map(n=>'dist/'+n)].map(async name=>
  [name,await readFile(resolve(root,name))])));
const host=`<!doctype html><meta charset="utf-8">
<style>body{margin:0}main{width:100vw}</style><main></main>
<script type="module">
  import {createChart} from './lib/sdk.mjs';
  window.chart=createChart(document.querySelector('main'),{url:'./dist/index.html',height:innerHeight,intervalMs:60000});
</script>`;

const start=Date.UTC(2026,2,1);
const history=Array.from({length:180},(_,i)=>({
  time:start+i*60000,open:100,close:100.5,low:98,high:103,volume:90
}));
const time=history.at(-14).time+7;
const sell=(wallet,price,walletId)=>({time,side:'sell',wallet,price,amount:1,...(walletId?{walletId}:{})});
const modern=[
  sell('同名钱包',100.11,'alpha'),
  sell('同名钱包',100.12,'alpha'),
  sell('同名钱包',101.11,'beta'),
  sell('同名钱包',101.12,'beta'),
  ...Array.from({length:123},(_,i)=>sell('钱包 '+String(i).padStart(3,'0'),100.5,'wallet-'+i)),
  {time,side:'buy',wallet:'独立买入钱包',walletId:'buy',price:100.33,amount:2}
];
const legacy=[sell('旧数据钱包 A',100.51),sell('旧数据钱包 A',100.52),sell('旧数据钱包 B',101.51)];
const buySelector='.trade-marker.trade-buy';
const sellSelector='.trade-marker.trade-sell[data-primary=true]';

const browser=await chromium.launch({
  ...testBrowserOptions(),timeout:5000
});
try {
  for(const [width,height] of [[1440,900],[1280,720],[390,844]]){
    const touch=width===390;
    const context=await browser.newContext({locale:'zh-CN',viewport:{width,height},hasTouch:touch,serviceWorkers:'block'});
    const page=await context.newPage();
    page.setDefaultTimeout(2200);
    page.setDefaultNavigationTimeout(4000);
    const errors=[];
    const external=[];
    page.on('pageerror',error=>errors.push(error.message));
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin){
        external.push(url.href);
        return route.abort();
      }
      const file=url.pathname.slice(1);
      if(!file)return route.fulfill({contentType:'text/html',body:host});
      if(!files.has(file))return route.fulfill({status:404,body:''});
      return route.fulfill({contentType:/\.m?js$/.test(file)?'text/javascript':'text/html',body:files.get(file)});
    });
    // A failed assertion stops this viewport. The hard deadline prevents repeated
    // polling actions or a stuck browser operation from leaving the suite running.
    const deadline=setTimeout(()=>void context.close().catch(()=>{}),15000);
    try{
      await page.goto(origin);
      await page.waitForFunction(()=>!!window.chart);
      await page.evaluate(({history,modern})=>{
        chart.setData(history,'WALLET/USD');
        chart.setTrades(modern);
      },{history,modern});
      const frame=page.frameLocator('iframe');
      const buy=frame.locator(buySelector);
      const sold=frame.locator(sellSelector);
      const detail=frame.locator('#trade-detail');
      const header=detail.getByText('关注钱包',{exact:false});
      const search=detail.getByLabel('搜索关注钱包',{exact:true});
      const rows=detail.locator('.wallet-member');
      const more=detail.getByRole('button',{name:'加载更多钱包',exact:true});
      const back=detail.getByRole('button',{name:'返回钱包列表',exact:true});
      const closer=detail.getByRole('button',{name:'关闭成交详情',exact:true});
      const wallet=detail.locator('.trade-wallet');
      const position=detail.locator('.trade-position');
      const next=detail.getByRole('button',{name:'查看下一笔成交',exact:true});
      const activate=locator=>touch?locator.tap():locator.click();
      const expectRows=async count=>{
        await rows.nth(count-1).waitFor();
        await rows.nth(count).waitFor({state:'detached'});
        assert.equal(await rows.count(),count);
      };

      await buy.waitFor();
      await sold.waitFor();
      assert.equal(await buy.count(),1);
      assert.equal(await sold.count(),1);assert.ok(await frame.locator('.trade-marker.trade-sell:not(.trade-overflow):not(.trade-edge) > .trade-avatar').count()<=3,'at most three visible wallet portraits per candle/side');
      const [b,s]=await Promise.all([buy.boundingBox(),sold.boundingBox()]);
      assert.ok(b&&s);
      const slot=await frame.locator('#plot').evaluate(c=>c.lumenView.slotWidth);
      assert.ok(Math.abs(Number(await buy.getAttribute('data-anchor-x'))-Number(await sold.getAttribute('data-anchor-x')))<=2*slot+2,'signals stay within one-slot placement nudges');
      assert.ok(b.y>=s.y+s.height||s.y>=b.y+b.height,'opposite signals remain separate');
      await activate(buy);
      assert.equal(await wallet.textContent(),'独立买入钱包');
      await activate(closer);
      await detail.waitFor({state:'hidden'});

      await activate(sold);
      await activate(back);
      await header.first().waitFor();
      await search.waitFor();
      const initial=await rows.count();
      assert.ok(initial>0&&initial<125,'127 sales are paginated into 125 distinct wallets');
      await more.waitFor();
      await activate(more);
      assert.ok(await rows.count()>initial,'more expands the visible wallet list');

      assert.match(await detail.locator('.wallet-count').textContent(),/125 个钱包 · 127 笔成交/);
      if(await sold.getAttribute('data-placement')==='edge'){assert.equal(await sold.getAttribute('data-count'),'127');assert.match(await sold.getAttribute('aria-label'),/127/);assert.match(await sold.getAttribute('title'),/127/);}else assert.equal(await sold.locator('.trade-marker-more').textContent(),'×2');
      assert.equal(await sold.locator('.trade-avatar').count(),1);
      await search.fill('钱包 122');
      await expectRows(1);
      assert.match(await rows.first().textContent(),/钱包 122/);

      await search.focus();
      await page.evaluate(rows=>chart.setTrades([rows[0],...rows]),modern);
      await detail.locator('.wallet-count').filter({hasText:'128 笔成交'}).waitFor();
      assert.equal(await search.inputValue(),'钱包 122');
      await expectRows(1);
      await page.evaluate(rows=>chart.setTrades(rows),modern);
      await detail.locator('.wallet-count').filter({hasText:'127 笔成交'}).waitFor();

      const records=[];
      for(const i of [0,1]){
        await search.fill('同名钱包');
        await expectRows(2);
        await activate(rows.nth(i));
        assert.equal(await wallet.textContent(),'同名钱包');
        assert.match(await position.textContent(),/1\s*\/\s*2/);
        const first=await detail.innerText();
        await activate(next);
        assert.match(await position.textContent(),/2\s*\/\s*2/);
        const second=await detail.innerText();
        const prices=[first,second].map(text=>text.match(/(?:100|101)\.1[12]/)?.[0]);
        assert.ok(prices.every(Boolean),'both distinct exact prices are present');
        records.push(prices.sort().join(','));
        await activate(back);
        await search.waitFor();
      }
      assert.deepEqual(records.sort(),['100.11,100.12','101.11,101.12']);
      await search.press('Escape');
      await detail.waitFor({state:'hidden'});

      await page.evaluate(()=>chart.setTrades([]));
      await sold.waitFor({state:'detached'});
      await page.evaluate(legacy=>chart.setTrades(legacy),legacy);
      await activate(sold);
      await activate(back);
      await search.waitFor();
      await expectRows(2);
      await activate(rows.filter({hasText:'旧数据钱包 A'}));
      assert.equal(await wallet.textContent(),'旧数据钱包 A');
      assert.match(await position.textContent(),/1\s*\/\s*2/);
      await activate(next);
      assert.match(await position.textContent(),/2\s*\/\s*2/);
      await activate(closer);
      await detail.waitFor({state:'hidden'});
      assert.deepEqual(errors,[]);
      assert.deepEqual(external,[]);
      console.log(`Wallet list regression passed at ${width}×${height}`);
    }finally{
      clearTimeout(deadline);
      await context.close();
    }
  }
}finally{
  await browser.close();
}
