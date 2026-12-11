// Run against an existing local static checkout. Fresh contexts isolate the language preference.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {contextFor,observePlotText,frames,layoutReady,openProviderSettings,loadProviderSample} from './media-demo.mjs';
import {leakedCopy,registeredAlertCaptions} from './i18n-copy-check.mjs';
import {loadBuiltinIndicators} from '../src/indicator-registry.mjs';

const origin=new URL(process.env.LUMEN_DEMO_URL||'http://127.0.0.1:4173');
const screenshots=process.env.LUMEN_I18N_SHOTS==='1',out=new URL('./i18n-shots/',import.meta.url);
const report={passed:false,checks:[],foreignRequests:0,errors:[],shots:[]};
const definitions=await loadBuiltinIndicators(),known=definitions.flatMap(def=>[def.name,def.id]).sort((a,b)=>b.length-a.length);
const alertCaptions=registeredAlertCaptions(definitions);
const expected={zh:{indicators:'指标',settings:'图表设置',lines:'线条',builtIn:'内置',language:'语言',draw:'绘图',layout:'布局选择',local:'本地模拟'},
 en:{indicators:'Indicators',settings:'Chart settings',lines:'Lines',builtIn:'Built-in',language:'Language',draw:'Drawings',layout:'Choose layout',local:'Local simulation'}};
let browser;
async function check(name,run){
 await run();report.checks.push(name);
}
async function scan(panel,lang,name){
 await frames(panel.page());
 await panel.waitFor({state:'visible'});
 const strings=await panel.evaluate(root=>{
  const copy=[],raw='style,script,svg,.script-highlight,[translate=no],.wallet-identity,.trade-source,#market-pick option,#wallet option:not([value=""]),[data-touch-symbol],#plugin-toolbar>*,.symbol-result,#plot-symbol';
  function visit(el){
   if(el.matches(raw)||el.hidden||!(el.localName==='option'||el.getClientRects().length)||getComputedStyle(el).visibility==='hidden')return;
   for(const attr of ['title','aria-label','placeholder','label']){
    if(attr==='title'&&el.matches('.wallet-member,.trade-source'))continue;
    const text=el.getAttribute(attr);if(text)copy.push({text});
   }
   for(const child of el.childNodes){
    if(child.nodeType===1)visit(child);
    if(child.nodeType===3&&el.localName!=='textarea'&&child.data.trim()&&el.id!=='title')copy.push({text:child.data.trim(),option:el.localName==='option'?el.value:undefined});
   }
  }
  visit(root);return copy;
 });
 assert.ok(strings.length,name+' has no visible copy');
 for(const {text,option} of strings){
  const registeredCaption=name==='alert indicator'?alertCaptions.get(option):undefined;
  assert.deepEqual(leakedCopy(text,lang,{known,registeredCaption}),[],name+' / '+text);
 }
}
async function canvasCopy(page,lang,name){
 await frames(page);
 const plots=page.locator('#plot:visible');
 assert.ok(await plots.count()>0,name+' has no plot');
 for(const canvas of await plots.all()){
  const labels=await canvas.evaluate(c=>Array.from(c[Symbol.for('lumen.recordedPlotText')]||[]));
  assert.ok(labels.length,name+' has no text from a painted frame');
  for(const label of labels)assert.deepEqual(leakedCopy(label,lang,{known}),[],name+' / '+label);
 }
}
async function shot(page,lang,name){
 if(!screenshots)return;
 const file=lang+'-'+name+'.png';
 await page.screenshot({path:fileURLToPath(new URL(file,out)),animations:'disabled'});
 report.shots.push(file);
}
const scenes=['toolbar','loading','indicators','drawing','settings','layout','status','mobile','pine','paper','multi-pane','alerts','wallet','watchlist','symbols','provider'];
async function run(lang,scene){
 const mobile=scene==='mobile';
 const context=await contextFor(browser,lang,{
  viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,
  reducedMotion:'reduce'},report,{provider:scene==='provider'});
 const label=lang+' '+scene,words=expected[lang];
 try{
  await observePlotText(context);
  const page=await context.newPage();page.setDefaultTimeout(8000);
  page.on('pageerror',e=>report.errors.push(label+' / '+e.message));
  if(scene==='toolbar'){
   // Sample from navigation, before the ordinary checks wait for host.lang.
   await page.addInitScript(({language,indicatorName,settingsTitle})=>{
    const samples=window.firstWorkspaceCopy={};
    function inspect(at){
     const host=document.querySelector('#chart>div'),root=host?.shadowRoot;
     if(samples.foundationMs===undefined&&root?.querySelector('#first-chart-canvas')?.lumenFoundationView?.count)samples.foundationMs=at;
     const indicator=root?.querySelector('.indicator-menu>summary');
     if(indicator){
      const indicatorLabel=indicator.getAttribute('aria-label'),title=root.querySelector('#chart-settings')?.title;
      if(samples.workspaceMs===undefined)Object.assign(samples,{workspaceMs:at,language:host.lang,
       indicator:indicatorLabel,settings:title,wrongLanguageFrames:0});
      if(host.lang===language&&indicatorLabel===indicatorName&&title===settingsTitle){
       samples.wrongLanguageMs=at-samples.workspaceMs;return;
      }
      samples.wrongLanguageFrames++;
     }
     requestAnimationFrame(inspect);
    }
    requestAnimationFrame(inspect);
   },{language:lang,indicatorName:words.indicators,settingsTitle:words.settings});
  }
  const go=path=>page.goto(new URL(path,origin).href);
  const host=page.locator('.lumen-workspace').first();
  const language=async target=>{
   await host.waitFor();
   await page.waitForFunction(lang=>window.chart?.element?.lang===lang,target);
  };
  if(scene==='layout')await go('/examples/layouts/?perf=1&layout=1');
  else if(scene==='status')await go('/dist/index.html');
  else if(scene==='provider'){await go('/examples/market-providers/');await language(lang);}
  else{await go('/examples/demo/');await language(lang);await page.waitForFunction(()=>window.demoData&&window.chart.element.shadowRoot.getElementById('plot')?.lumenView?.count>0);}
  assert.equal(await page.evaluate(()=>localStorage.getItem('lumen.ui.language')),null);
  if(mobile){
   await check(label+' bottom sheet',async()=>{
    const bar=host.locator('.thumb-toolbar');await bar.waitFor();await shot(page,lang,'mobile');await scan(bar,lang,'thumb toolbar');
    await bar.getByRole('button',{name:words.draw,exact:true}).click();
    const sheet=host.locator('.thumb-dialog');await scan(sheet,lang,'drawing sheet');
    await page.keyboard.press('Escape');
   });
   await canvasCopy(page,lang,label);return;
  }
  if(scene==='toolbar')await check(label,async()=>{
   await page.waitForFunction(()=>window.firstWorkspaceCopy.wrongLanguageMs!==undefined);
   const first=await page.evaluate(()=>window.firstWorkspaceCopy);
   (report.firstWorkspaceCopy??={})[lang]=first;
   assert.equal(first.language,lang);
   assert.equal(first.indicator,words.indicators);
   assert.equal(first.settings,words.settings);
   assert.equal(first.wrongLanguageFrames,0);
   await shot(page,lang,'desktop');
   assert.equal(await host.locator('.indicator-menu>summary').getAttribute('aria-label'),words.indicators);
   assert.equal(await host.locator('#chart-settings').getAttribute('title'),words.settings);
   const fx=host.locator('.lumen-fx-toggle');
   await fx.waitFor({state:'attached'});
   const fxName=lang==='zh'?'钱包标记动效':'Wallet marker animations';
   assert.equal((await fx.textContent()).trim(),fxName);
   assert.equal(await fx.locator('input').getAttribute('aria-label'),fxName);
   await scan(host.locator('.topbar'),lang,'toolbar');
  });
  if(scene==='loading')await check(label,async()=>{
   // The recorded feed resolves history locally. Sample synchronously while
   // the public interval change is awaiting history, then verify recovery.
   const state=await page.evaluate(async()=>{
    const chart=window.chart,root=chart.element.shadowRoot,plot=root.getElementById('plot-stack');
    const shell=plot.closest('.lumen-workspace'),interval=chart.interval==='5m'?'1m':'5m';
    const before=shell.classList.contains('loading'),pending=chart.setInterval(interval);
    const during=shell.classList.contains('loading'),copy=getComputedStyle(plot,'::after').content;
    await pending;
    return {before,during,copy,after:shell.classList.contains('loading'),interval,loadedInterval:chart.interval};
   });
   assert.deepEqual([state.before,state.during,state.after],[false,true,false]);
   assert.equal(state.loadedInterval,state.interval);
   assert.equal(state.copy,JSON.stringify(lang==='en'?'Loading market data…':'加载行情…'));
   await page.waitForFunction(()=>window.chart.element.shadowRoot.getElementById('plot')?.lumenView?.count>0);
  });
  if(scene==='indicators')await check(label,async()=>{
   await host.locator('.indicator-menu>summary').click();const dialog=host.locator('.indicator-modal');
   await dialog.getByRole('tab',{name:words.builtIn,exact:true}).waitFor();
   await dialog.locator('[data-indicator-search]').waitFor();
   // The catalog and its translations are separate lazy imports.
   const search=dialog.locator('[data-indicator-search]');
   await search.fill('SMA');await dialog.locator('[data-add-indicator="SMA"]').waitFor();
   if(lang==='en')await page.waitForFunction(()=>!/[\u3400-\u9fff]/.test(window.chart.element.shadowRoot.querySelector('[data-add-indicator="SMA"]').textContent));
   await search.fill('');
   await shot(page,lang,'indicators');await scan(dialog,lang,'indicators');await page.keyboard.press('Escape');
  });
  if(scene==='drawing')await check(label,async()=>{
   const trigger=host.locator('[data-drawing-group=lines]');
   assert.equal(await trigger.getAttribute('aria-label'),words.lines);await trigger.click();
   const menu=host.locator('.drawing-flyout');await scan(menu,lang,'drawing menu');
   await menu.locator('[data-drawing-tool="趋势线"]').click();
   assert.equal(await host.locator('#tool').inputValue(),'趋势线');
   await host.locator('#chart-settings').click();
   const target=lang==='zh'?'en':'zh';
   await host.locator('[data-ui-language]').selectOption(target);await language(target);
   assert.equal(await host.locator('#tool').inputValue(),'趋势线');
  });
  if(scene==='settings')await check(label,async()=>{
   const originalTool=await host.locator('#tool').inputValue();
   await host.locator('#chart-settings').click();const dialog=host.locator('.appearance-dialog');
   await dialog.getByRole('combobox',{name:words.language,exact:true}).waitFor();await shot(page,lang,'settings');
   for(const tab of await dialog.locator('[role=tab]').all()){await tab.click();await scan(dialog,lang,'appearance '+await tab.textContent());}
   await dialog.locator('[data-settings-tab=symbol]').click();
   const select=dialog.locator('[data-ui-language]');await select.focus();
   const target=lang==='en'?'zh':'en';await select.selectOption(target);
   assert.equal(await select.evaluate(el=>el.getRootNode().activeElement===el),true);
   assert.equal(await select.getAttribute('aria-label'),expected[target].language);
   assert.equal(await host.locator('#chart-settings').getAttribute('title'),expected[target].settings);
   assert.equal(await host.locator('#tool').inputValue(),originalTool);await language(target);
   await scan(dialog,target,'switched settings');await page.reload();await language(target);
   assert.equal(await host.locator('#chart-settings').getAttribute('aria-label'),expected[target].settings);
   await host.locator('#chart-settings').click();await host.locator('[data-ui-language]').selectOption(lang);
  });
  if(scene==='layout')await check(label,async()=>{
   const layout=page.locator('.lumen-layout');
   await layout.locator('nav>button').filter({hasText:lang==='en'?/^Layout…$/:/^布局…$/}).first().click();
   const dialog=layout.locator('.lumen-layout-dialog');await dialog.getByText(words.layout,{exact:true}).waitFor();
   await scan(dialog,lang,'layout dialog');
  });
  if(scene==='status')await check(label,async()=>{
   await page.locator('html[lang="'+lang+'"]').waitFor();
   await scan(page.locator('#status'),lang,'status');
   assert.equal(await page.locator('#status').textContent(),words.local);
   await page.locator('#theme>summary').click();await scan(page.locator('.appearance-card'),lang,'appearance menu');
   await page.locator('#menu-close').click();
  });
  if(scene==='pine')await check(label,async()=>{
   await page.evaluate(async()=>{
    const key=chart.scripts.add('//@version=5\nindicator("EMA 12", overlay=true)\nplot(ta.ema(close,12))');
    await chart.scripts.ready();await chart.scripts.open(key);
   });
   const editor=host.locator('.lumen-script-editor');
   await editor.getByText(lang==='en'?'Computed · EMA 12':'已计算 · EMA 12',{exact:true}).waitFor();
   await editor.locator('.pine-compat-banner').waitFor();
   await editor.locator('.pine-report>summary').click();
   await scan(editor,lang,'Pine editor and compatibility report');
  });
  if(scene==='paper')await check(label,async()=>{
   await page.evaluate(async()=>{await chart.configureCrypto({mode:'offline',paper:true});await chart.paper.open();});
   const ticket=host.locator('.paper-dialog');
   await ticket.getByRole('button',{name:lang==='en'?'Submit paper order':'提交模拟订单'}).waitFor();
   await ticket.locator('details>summary').click();
   await scan(ticket,lang,'paper estimate and account settings');
   await ticket.locator('[data-paper-place]').click();
   await ticket.locator('.paper-row').first().waitFor();
   await scan(ticket,lang,'paper position');await canvasCopy(page,lang,'paper position');
   await ticket.getByRole('button',{name:lang==='en'?'Close all':'全部平仓',exact:true}).click();
   for(const tab of ['orders','history']){
    await ticket.locator('[data-paper-tab="'+tab+'"]').click();
    await ticket.locator('.paper-row').first().waitFor();await scan(ticket,lang,'paper '+tab);
   }
   const amount=ticket.getByRole('spinbutton',{name:lang==='en'?'Size / amount':'数量/金额',exact:true});
   await amount.fill('0');await ticket.locator('.paper-risk[data-error=true]').waitFor();
   await scan(ticket,lang,'paper validation');
  });
  if(scene==='multi-pane')await check(label,async()=>{
   await layoutReady(page,'4',lang);
   const gaps=page.locator('#demo-layout #history-note:visible');
   await gaps.first().waitFor();for(const gap of await gaps.all())await scan(gap,lang,'pane history gaps');
   for(const status of await page.locator('#demo-layout #status:visible').all())await scan(status,lang,'pane status');
   await scan(page.locator('#demo-layout nav').first(),lang,'layout controls');
  });
  if(scene==='alerts')await check(label,async()=>{
   await page.evaluate(()=>chart.alerts.open());const dialog=host.locator('.advanced-alert-dialog');
   await dialog.getByRole('button',{name:lang==='en'?'Save alert':'保存提醒',exact:true}).waitFor();
   for(const disclosure of await dialog.locator('details>summary').all())await disclosure.click();
   for(const kind of ['price','indicator','drawing']){
    await dialog.getByLabel(lang==='en'?'Alert type':'提醒类型',{exact:true}).selectOption(kind);
    await scan(dialog,lang,'alert '+kind);
   }
  });
  if(scene==='wallet')await check(label,async()=>{
   await host.locator('.trade-marker:visible').first().click();
   const detail=host.locator('#trade-detail:not([data-preview])');await scan(detail,lang,'wallet detail');
   const members=detail.locator('.wallet-back');if(await members.isVisible()){await members.click();await scan(detail,lang,'wallet members');}
  });
  if(scene==='watchlist')await check(label,async()=>{
   await page.evaluate(()=>chart.watchlist.open());
   const dialog=host.locator('.watchlist-transfer-dialog');await dialog.locator('textarea').fill('ETH/USDC');
   for(const action of (lang==='en'?['Preview','Import','Export']:['预览','导入','导出'])){
    await dialog.getByRole('button',{name:action,exact:true}).click();await scan(dialog,lang,'watchlist '+action);
   }
   assert.equal((await dialog.locator('textarea').inputValue()).trim(),'ETH/USDC');
   assert.match(await dialog.locator('.watchlist-import-preview').innerText(),lang==='en'?/^Exported .*1/:/^已导出全部 1/);
  });
  if(scene==='symbols')await check(label,async()=>{
   await page.evaluate(()=>chart.searchSymbols('ETH'));const dialog=host.locator('.symbol-search-dialog');
   await scan(dialog,lang,'symbol search');await dialog.getByRole('combobox').fill('NOMATCH42');
   await dialog.getByText(lang==='en'?'No matching symbols':'无匹配品种',{exact:true}).waitFor();await scan(dialog,lang,'symbol empty state');
  });
  if(scene==='provider')await check(label,async()=>{
   const panel=await openProviderSettings(page,lang);
   await scan(page.locator('.provider-top'),lang,'provider header');await scan(panel,lang,'provider settings');
   for(const asset of ['forex','stock']){
    await loadProviderSample(page,panel,lang,asset);
    await scan(panel,lang,'provider '+asset);await scan(page.locator('#provider-badge'),lang,'provider badge');
    await canvasCopy(page,lang,'provider '+asset);
   }
  });
  await canvasCopy(page,scene==='drawing'?(lang==='zh'?'en':'zh'):lang,label);
 }finally{await context.close();}
}
try{
 assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
 if(screenshots)await mkdir(out,{recursive:true});
 const {chromium}=await installedPlaywright();browser=await chromium.launch({executablePath:chromiumPath()});
 for(const lang of ['zh','en'])for(const scene of scenes){
  try{await run(lang,scene);}catch(error){report.errors.push(lang+' '+scene+' / '+error.message);}
 }
}catch(error){report.errors.push(error.message);}
finally{
 await browser?.close();
 if(screenshots)for(const lang of ['zh','en'])for(const view of ['desktop','indicators','settings','mobile']){
  const file=lang+'-'+view+'.png';if(!report.shots.includes(file))report.errors.push('Missing screenshot in this run: '+file);
 }
 if(report.foreignRequests)report.errors.push('Unexpected external requests: '+report.foreignRequests);
 report.passed=report.errors.length===0;
 await writeFile(new URL('./i18n-browser-results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));if(!report.passed)process.exitCode=1;
}
