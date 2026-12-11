// Run outside the sandbox. Starts its own loopback relay and closes all resources.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {installedPlaywright,chromiumPath} from './playwright-installed.mjs';
import {createAgentRelay} from '../examples/agent/relay.mjs';
import {runDev7Checks} from './dev7-checks.mjs';
const result={started:new Date().toISOString(),pageErrors:[],consoleErrors:[],passed:false};let browser,relay;
try{
 relay=createAgentRelay();await new Promise(r=>relay.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+relay.server.address().port;
 const {chromium}=await installedPlaywright();browser=await chromium.launch({executablePath:chromiumPath()});const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},hasTouch:true});page.setDefaultTimeout(30000);
 page.on('pageerror',e=>result.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')result.consoleErrors.push(m.text());});
 result.review=await runDev7Checks(page,url+'/examples/agent/?relay=1');await page.waitForFunction(()=>window.agentRelayConnected===true);
 const {stdout}=await promisify(execFile)(process.execPath,['examples/agent/cli.mjs','{"cmd":"getState"}'],{env:{...process.env,LUMEN_AGENT_URL:url}});const cli=JSON.parse(stdout);assert.equal(cli.ok,true);assert.equal(cli.data.interval,'5m');result.cli=cli.data;
 const bridge=await page.evaluate(()=>new Promise(resolve=>{const id='browser-bridge',listener=e=>{if(e.data?.type==='lumen:agent:result'&&e.data.id===id){window.removeEventListener('message',listener);resolve(e.data.result);}};window.addEventListener('message',listener);window.postMessage({type:'lumen:agent',chart:'agent-chart',id,command:{cmd:'getState'}},location.origin);}));assert.equal(bridge.ok,true);
 await page.evaluate(async()=>{await chart.exec({cmd:'setTheme',theme:'dark'});window.dispatchEvent(new MessageEvent('message',{origin:'https://evil.test',source:window,data:{type:'lumen:agent',chart:'agent-chart',id:'blocked',command:{cmd:'setTheme',theme:'light'}}}));});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));assert.equal(await page.evaluate(()=>chart.element.shadowRoot.querySelector('.lumen-workspace').dataset.scheme),'dark');
 const positions=await page.evaluate(async()=>{const s=(await chart.exec({cmd:'getState'})).data;return chart.exec({cmd:'placePosition',side:'long',time:s.range.from,endTime:s.range.to,entry:s.lastPrice,tp:s.lastPrice+2,sl:s.lastPrice-1});});assert.equal(positions.ok,true);
 const screenshot=await page.evaluate(()=>chart.exec({cmd:'screenshot'}));assert.ok(screenshot.data.startsWith('data:image/png;base64,'));
 const before=(await page.evaluate(()=>chart.exec({cmd:'getState'}))).data;await page.reload();await page.waitForFunction(()=>document.body.dataset.ready==='true');const after=(await page.evaluate(()=>chart.exec({cmd:'getState'}))).data;assert.deepEqual(after.drawings,before.drawings);assert.deepEqual(after.alerts,before.alerts);assert.deepEqual(after.indicators,before.indicators);
 await page.setViewportSize({width:1440,height:900});await page.locator('[data-watchlist-open]').click();await page.locator('[data-watchlist-symbol=eth]').waitFor({state:'visible'});await page.reload();await page.waitForFunction(()=>document.body.dataset.ready==='true');await page.locator('[data-watchlist-symbol=eth]').waitFor({state:'visible'});result.watchlistRestored=true;
 result.element=await page.evaluate(async()=>{await import('/lib/lumen-element.mjs');const el=document.createElement('lumen-chart');el.agentBridge={readOnly:true};el.datafeed={info:()=>({symbol:'ETH sample',priceScale:100,intervals:['1m']}),history:async()=>agentData.record.bars.slice(-5),subscribe:()=>()=>{}};el.setAttribute('height','400');el.hidden=true;document.body.append(el);await el.ready;const read=await el.exec({cmd:'getState'}),write=await el.exec({cmd:'setTheme',theme:'light'});el.remove();const removed=await el.exec({cmd:'getState'});return {read,write,removed};});
 assert.equal(result.element.read.ok,true);assert.equal(result.element.write.error.code,'READ_ONLY');assert.equal(result.element.removed.error.code,'NOT_CONNECTED');
 assert.deepEqual(result.pageErrors,[]);assert.deepEqual(result.consoleErrors,[]);result.passed=true;
}catch(error){result.failure={message:error.message,stack:error.stack};process.exitCode=1;console.error(error);}
finally{await browser?.close();await relay?.close();result.finished=new Date().toISOString();await writeFile('tools/agent-results.json',JSON.stringify(result,null,2)+'\n');console.log('Results: tools/agent-results.json');}
