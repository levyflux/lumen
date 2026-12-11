import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {marketServer} from '../examples/real-markets/serve.mjs';

const server=marketServer('dex');
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const screenshotDir=process.env.MARKET_SCREENSHOTS;
let browser;
try{
  browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
  if(screenshotDir)await mkdir(screenshotDir,{recursive:true});
  for(const [width,height] of [[1440,900],[1280,720],[390,844],[320,730]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<400});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.goto(base);
      const dex=await (await page.request.get(base+'/examples/real-markets/data/dex.json')).json();
      const marker=page.locator('.trade-marker').last();await marker.click();
      const detail=page.locator('.trade-detail:visible');
      if(await detail.locator('.wallet-member').count())await detail.locator('.wallet-member').first().click();
      const proof=detail.locator('a.trade-source');
      const href=await proof.getAttribute('href'),logLabel=await proof.textContent();
      const trade=dex.trades.find(t=>href==='https://etherscan.io/tx/'+t.tx+'#eventlog'&&logLabel.includes('Log '+t.logIndex+' '));
      assert.ok(trade,'link must match the displayed fill and event index');
      const fields=await detail.locator('dd').allTextContents();
      assert.ok(fields.includes(String(trade.amount)));assert.ok(fields.some(v=>Number(v.replaceAll(',',''))===trade.price));
      // Exercise the outbound click, with only the third-party destination intercepted.
      await page.context().route('https://etherscan.io/**',route=>route.fulfill({body:'Receipt destination test'}));
      const popupPromise=page.waitForEvent('popup');await proof.click();const popup=await popupPromise;
      await popup.waitForLoadState();assert.equal(popup.url(),href);await popup.close();
      if(screenshotDir)await page.screenshot({path:join(screenshotDir,'dex-'+width+'.png')});
      await page.locator('#cex').click();
      const cex=await (await page.request.get(base+'/examples/real-markets/data/cex.json')).json();
      const funding=page.locator('[data-series="FUNDING"]'),oi=page.locator('[data-series="OI"]');
      await funding.waitFor();await oi.waitFor();
      assert.equal(await page.locator('[data-pane]').count(),2);
      const plot=page.locator('#plot');await plot.focus();
      // Walk the shared crosshair to an actual settlement and the adjacent empty hour.
      const settlement=cex.funding.at(-1),bar=cex.candles.find(b=>b.time===settlement.time);
      const index=cex.candles.indexOf(bar),readTime=page.locator('#info time');
      for(let i=cex.candles.length-1;i>index;i--){
        await plot.press('ArrowLeft');
        const expected=new Date(cex.candles[i-1].time).toISOString().slice(5,19).replace('T',' ')+' UTC';
        await page.waitForFunction(value=>document.querySelector('#chart').firstElementChild.shadowRoot.querySelector('#info time')?.textContent===value,expected);
      }
      const read=await funding.getAttribute('aria-description');
      assert.equal(Number(read.replace('%','').trim()),settlement.value);
      const value=Number((await oi.getAttribute('aria-description')).replaceAll(',','').replace('BTC','').trim());
      assert.ok(Math.abs(value-cex.oi.find(p=>p.time===settlement.time).value)<=.0051);
      assert.ok((await readTime.textContent()).includes(new Date(bar.time).toISOString().slice(11,19)));
      const close=await page.locator('#info b').nth(3).textContent();
      assert.equal(Number(close.replaceAll(',','')),bar.close);
      if(screenshotDir)await page.screenshot({path:join(screenshotDir,'cex-'+width+'.png')});
      await plot.press('ArrowRight');
      await page.waitForFunction(()=>document.querySelector('#chart').firstElementChild.shadowRoot.querySelector('[data-series=FUNDING]').getAttribute('aria-description')==='—');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.locator('#sources').click();await page.locator('#source-dialog[open]').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('link',{name:'双图对照'}).click();
      const linked=await (await page.request.get(base+'/examples/real-markets/data/pair.json')).json();
      await page.locator('#peer-chart [data-series="OI"]').waitFor();
      assert.ok(await page.locator('#peer-chart #title').textContent()==='ETHUSDT PERP');
      await page.locator('#open-records').click();
      const event=linked.dex.trades.at(-1);
      await page.locator('.record[data-time="'+event.time+'"]').first().click();
      for(const [host,step] of [['chart',300000],['peer-chart',300000]]){
        const expected=new Date(Math.floor(event.time/step)*step).toISOString().slice(5,19).replace('T',' ')+' UTC';
        await page.waitForFunction(({host,expected})=>document.getElementById(host).firstElementChild.shadowRoot.querySelector('#info time')?.textContent===expected,{host,expected});
      }
      const linkedPlot=page.locator('#chart #plot');
      await linkedPlot.focus();await linkedPlot.press('ArrowLeft');
      await page.waitForFunction(t=>{
        const read=id=>document.getElementById(id).firstElementChild.shadowRoot.querySelector('#info time')?.textContent;
        return read('chart')===read('peer-chart') && read('chart')!==t;
      },new Date(Math.floor(event.time/300000)*300000).toISOString().slice(5,19).replace('T',' ')+' UTC');
      if(width>800)await page.locator('#close-records').click();
      if(width>800){
        const box=await linkedPlot.boundingBox();
        const before=await page.locator('#chart #info time').textContent();
        await page.mouse.move(box.x+(box.width-72)*.35,box.y+box.height*.30);
        await page.waitForFunction(old=>{
          const read=id=>document.getElementById(id).firstElementChild.shadowRoot.querySelector('#info time').textContent;
          return read('chart')!==old && read('chart')===read('peer-chart');
        },before);
      }
      await page.waitForFunction(()=>[...document.querySelector('#chart').firstElementChild.shadowRoot.querySelectorAll('.trade-marker img')].every(img=>img.complete&&img.naturalWidth>0));
      if(screenshotDir)await page.screenshot({path:join(screenshotDir,'pair-'+width+'.png')});
      if(width>=1000)assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight));
      assert.deepEqual(errors,[]);
      console.log('PASS receipt link, settled and non-settled crosshair, viewport',width,height);
    }finally{await page.close();}
  }
  const failed=await browser.newPage();
  try{
    await failed.route('**/data/dex.json',route=>route.fulfill({status:503,body:''}));
    await failed.goto(base);await failed.getByRole('alert').waitFor();
    assert.match(await failed.getByRole('alert').textContent(),/503/);
    assert.ok(await failed.locator('#open-records').isDisabled());
    await failed.locator('#cex').click();await failed.locator('[data-series="OI"]').waitFor();
    console.log('PASS snapshot failure and recovery through workspace navigation');
  }finally{await failed.close();}
}finally{await browser?.close();server.close();await once(server,'close');}
