import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {en,zh} from '../src/ui-messages.mjs';
import {entries as indicatorCopy} from '../src/ui-indicator-messages.mjs';
import {createLocale,display,localeKey,message,loadPanelMessages,loadIndicatorMessages} from '../src/ui-i18n.mjs';
import {TOOL_GROUPS} from '../src/drawing-extras.mjs';
import {LAYOUT_PRESETS} from '../src/layout-presets.mjs';
import {loadBuiltinIndicators} from '../src/indicator-registry.mjs';
import {leakedCopy,registeredAlertCaptions} from '../tools/i18n-copy-check.mjs';
const source=file=>readFile(new URL('../'+file,import.meta.url),'utf8');
const startupKeys=new Set(Object.keys(en));
await loadPanelMessages();
const slots=value=>Array.from(value.matchAll(/\{\w+\}/g),match=>match[0]).sort();

test('the production entry requests the language catalog after the neutral canvas paint barrier',async()=>{
 const {firstChartBytes}=await import('../tools/first-chart-bytes.mjs');
 const report=await firstChartBytes();
 const eager=new Set(report.beforePaint.files.flatMap(row=>row.sourceModules));
 for(const file of ['src/ui-i18n.mjs','src/ui-messages.mjs','src/ui-panel-messages.mjs','src/workspace-shell.mjs'])
  assert.ok(!eager.has(file),file);
 const {outputs}=JSON.parse(await source('dist/.build/bundle-metafile.json'));
 const requests=outputs['dist/direct.mjs'].imports.filter(row=>row.kind==='dynamic-import');
 assert.ok(requests.some(row=>outputs[row.path]?.entryPoint==='src/ui-i18n.mjs'));
});

test('language selection prefers a valid stored override, then browser language',()=>{
 for(const [saved,language,expected] of [['en','zh-Hant','en'],['zh','en-US','zh'],['invalid','zh-TW','zh'],[null,'ZH-hk','zh'],[undefined,'fr-FR','en'],[undefined,undefined,'en']]){
  const state=createLocale({localStorage:{getItem:key=>{assert.equal(key,localeKey);return saved;}},navigator:{language}});
  assert.equal(state.current,expected);
 }
});

test('language survives denied storage in memory and only announces changes once',()=>{
 for(const win of [{get localStorage(){throw Error('denied');}},{localStorage:{getItem(){throw Error('denied');},setItem(){throw Error('quota');}}}]){
  const state=createLocale(win),changes=[],stop=state.subscribe(lang=>changes.push(lang));
  state.set('zh');state.set('zh');state.set('invalid');
  assert.equal(state.t('品种'),'品种');assert.deepEqual(changes,['zh']);
  stop();state.set('en');assert.deepEqual(changes,['zh']);
  assert.equal(state.t('未收录的原文'),'未收录的原文');
 }
 const values=new Map(),win={localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}};
 createLocale(win).set('zh');assert.equal(createLocale(win).current,'zh');
});

test('authored message tables have matching nonempty translations and named arguments',()=>{
 assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort());
 for(const key of Object.keys(zh)){
  assert.ok(zh[key].trim()&&en[key].trim(),key);assert.deepEqual(slots(en[key]),slots(zh[key]),key);
  assert.deepEqual(leakedCopy(en[key],'en'),[],key);
  assert.deepEqual(leakedCopy(zh[key].replace(/\{\w+\}/g,''),'zh'),[],key);
 }
 assert.equal(message('en','显示 {n} / {m}',{n:12,m:58}),'Showing 12 / 58');
 assert.deepEqual(leakedCopy('显示 Legacy menu','zh'),['Legacy','menu']);
 assert.deepEqual(leakedCopy('Close 指标','en'),['Close 指标']);
});

test('all Chinese template text and accessible attributes, drawing keys and layout presets have English display copy',async()=>{
 const template=(await source('src/page.html')).replace(/<!--[^]*?-->/g,'');
 const strings=[...template.matchAll(/>([^<>]*)<|(?:aria-label|title|placeholder|label)="([^"]*)"/g)].map(m=>(m[1]??m[2]).trim());
 // Read attributes separately too: a preceding text match can consume the opening tag.
 strings.push(...[...template.matchAll(/(?:aria-label|title|placeholder|label)="([^"]*)"/g)].map(m=>m[1]));
 strings.push(...Object.values(TOOL_GROUPS).flat(),...LAYOUT_PRESETS.map(p=>p.name));
 for(const key of strings.filter(key=>/\p{Script=Han}/u.test(key)))assert.deepEqual(leakedCopy(display('en',key),'en'),[],key);
});

test('registered indicator names, parameters and descriptions have English copy without changing IDs',async()=>{
 const defs=await loadBuiltinIndicators();await loadIndicatorMessages();
 for(const def of defs){
  for(const key of [def.name,def.description,...def.inputs.map(input=>input.label)].filter(Boolean)){
   const result=display('en',key);
   assert.deepEqual(leakedCopy(result,'en'),[],def.id+': '+key);
  }
 }
 for(const [key,value] of Object.entries(indicatorCopy))assert.ok(value.trim()&&defs.some(d=>d.name===key||d.description===key||d.inputs.some(i=>i.label===key)),key);
});

test('locale code and tables are outside the direct first-paint import graph',async()=>{
 const {outputs}=JSON.parse(await source('dist/.build/bundle-metafile.json'));
 const seen=new Set();
 function visit(name){if(seen.has(name))return;seen.add(name);const output=outputs[name];assert.ok(output,name);
  assert.ok(!Object.keys(output.inputs).some(path=>/ui-(?:i18n|(?:(?:panel|indicator)-)?messages)\.mjs$/.test(path)),name);
  for(const link of output.imports)if(!link.external&&link.kind!=='dynamic-import')visit(link.path);
 }
 visit('dist/direct.mjs');
});

test('repeated hydration preserves option values and only writes changed copy',async()=>{
 const {createCopyWriter}=await import('../src/ui-i18n.mjs');
 const state=createLocale({navigator:{language:'en'}}),write=createCopyWriter(state);
 const option={localName:'option',value:'趋势线',dataset:{}},text={parentElement:option};
 let caption='趋势线',writes=0;
 const render=()=>write(text,'text',caption,next=>{caption=next;writes++;});
 render();render();assert.equal(caption,'Trend line');assert.equal(writes,1);
 state.set('zh');render();render();assert.equal(caption,'趋势线');assert.equal(writes,2);
 assert.equal(option.value,'趋势线');
 caption='水平线';state.set('en');render();assert.equal(caption,'Horizontal line');
 const custom={dataset:{uiLiteral:'保存'}};let title='保存 · 独立窗格';
 write(custom,'title',title,next=>title=next);assert.equal(title,'保存 · Separate pane');
 assert.equal(display('en','搜索失败 · 保存'),'Search failed · 保存');
});

test('on-chart alert options show localized parameter values in indicator input order',async()=>{
 const {onChartIndicatorCaption}=await import('../src/alert-dialog.mjs');
 const defs=await loadBuiltinIndicators(),ema=defs.find(d=>d.id==='EMA'),output=ema.outputs[0];
 for(const [params,zhValues,enValues] of [
  [{source:'close',period:20},' (20, 收盘)',' (20, Close)'],
  [{source:'open'},' (开盘)',' (Open)'],[{source:'high'},' (最高)',' (High)'],
  [{source:'low'},' (最低)',' (Low)'],[{source:'volume'},' (成交量)',' (Volume)'],
  [{},'','']
 ]){
  const caption=onChartIndicatorCaption(ema,params,output);
  for(const [lang,expected] of [['zh','图上 EMA'+zhValues+' · EMA'],['en','On chart EMA'+enValues+' · EMA']]){
   const actual=display(lang,caption);
   assert.equal(actual,expected);assert.doesNotMatch(actual,/[{}"]|period|source/);
   assert.deepEqual(leakedCopy(actual,lang),[]);
  }
 }
 assert.equal(display('zh','图上 EMA (hlc3) · EMA'),'图上 EMA (HLC3) · EMA');
 for(const word of ['period','source','close','Open the settings'])
  assert.ok(leakedCopy('图上 EMA · '+word,'zh').length,word);
});

test('Chinese alert options accept technical series identities and still detect English instructions',async()=>{
 await loadIndicatorMessages();
 assert.equal(display('zh','Net volume'),'净成交量');
 const defs=await loadBuiltinIndicators(),captions=registeredAlertCaptions(defs);
 const known=defs.flatMap(d=>[d.name,d.id]).sort((a,b)=>b.length-a.length);
 for(const def of defs)assert.deepEqual(leakedCopy(def.shortName,'zh',{known}),[],def.shortName);
 for(const def of defs)for(const output of def.outputs){
  const text=display('zh',def.name+' · '+output.label);
  const registeredCaption=captions.get(def.id+':'+output.key);
  assert.deepEqual(leakedCopy(text,'zh',{known,registeredCaption}),[],text);
 }
 for(const text of ['VI+ / VI−','+DI / −DI','%K / %D','AC KO BBTrend TRIX','ADX ATR OBV VWAP CCI ROC MFI','R1 R2 R3 R4 R5 S1 S2 S3 S4 S5'])
  assert.deepEqual(leakedCopy(text,'zh'),[],text);
 const caption=[...captions.values()].find(text=>text.endsWith(' · Signal'));
 assert.ok(caption);
 for(const text of ['Vortex','Signal','Open the Vortex settings',caption+' · Open the settings','涡旋 Vortex · Signal'])
  assert.ok(leakedCopy(text,'zh',{known,registeredCaption:caption}).length,text);
});

test('the browser scanner accepts registered terminology and rejects mixed-language controls',async()=>{
 const defs=await loadBuiltinIndicators(),known=defs.flatMap(d=>[d.name,d.id]).sort((a,b)=>b.length-a.length);
 for(const def of defs)for(const text of [def.name,def.description].filter(Boolean))
  assert.deepEqual(leakedCopy(display('zh',text),'zh',{known}),[],text);
 assert.deepEqual(leakedCopy('MACD · DIF · DEA · RSI · EMA · SMA · BOLL · OHLC · TP · SL · Pine','zh'),[]);
 assert.deepEqual(leakedCopy('MACD · DIF · Open the settings','zh'),['Open','the','settings']);
 assert.deepEqual(leakedCopy('RSI · open settings','zh',{known}),['open','settings']);
});

test('appearance field names, enum labels and tabs use the chosen language',async()=>{
 const dialog=await source('src/appearance-dialog.mjs');
 for(const group of ['names','labels','optionNames']){
  const fields=dialog.match(new RegExp('const '+group+'=\\{([^}]+)\\}'))[1];
  for(const match of fields.matchAll(/:'([^']+)'/g)){
   const text=match[1];assert.deepEqual(leakedCopy(display('en',text),'en'),[],text);
   assert.deepEqual(leakedCopy(display('zh',text),'zh'),[],text);
  }
 }
 assert.equal(display('en','上涨实体不透明度 %'),'Up body opacity %');
 assert.equal(display('en','同步 时间范围'),'Sync Time range');
 assert.equal(display('en','共 12,345 根 K 线'),'12,345 bars');
});

test('dynamically constructed toolbar and settings controls have bilingual labels',async()=>{
 const files=['effects.mjs','appearance.js','appearance-dialog.mjs','appearance-sheet.mjs',
  'wallet-flow-controls.mjs','watchlist-launcher.mjs','indicator-picker.mjs',
  'replay-controls.mjs','mobile-workspace.mjs','layout-ui.mjs','layout-dialogs.mjs',
  'drawing-extras.mjs','plot-context.mjs','alert-dialog.mjs','alert-list-view.mjs',
  'script-alert-ui.mjs','wallet-detail-ui.mjs','avatar-preferences.mjs','backtest-panel.mjs','backtest-trade-table.mjs','../examples/demo/demo.mjs'];
 // Read complete literal labels at their DOM sinks. Composite messages have
 // separate formatting tests; option IDs, icon names and callbacks are values.
 const sinks=[
  /(?:setAttribute\(\s*['"](?:aria-label|title|placeholder|label)['"]\s*,\s*|['"](?:aria-label|title|placeholder)['"]\s*:\s*|\.(?:title|ariaLabel|placeholder)\s*=\s*)(['"])([^'"\n]+)\1(?!\s*\+)/g,
  /(?:\b(?:make|el)\(\s*['"](?:button|option|label|summary|strong|textarea|small)['"]\s*,\s*|\.append\(\s*(?:\w+,\s*)?|\b(?:new Option|createTextNode|action|control|add)\(\s*)(['"])([^'"\n]+)\1(?=\s*[,)]|;)/g,
  /\[\s*['"][a-z][\w-]*['"]\s*,\s*(['"])([^'"\n]+)\1\s*\]/g
 ];
 for(const file of files){
  const code=await source('src/'+file);
  const labels=sinks.flatMap(pattern=>Array.from(code.matchAll(pattern),match=>match[2].trim()));
  for(const label of new Set(labels.filter(text=>/\p{Script=Han}/u.test(text)))){
   assert.deepEqual(leakedCopy(display('en',label),'en'),[],file+' / '+label);
   assert.deepEqual(leakedCopy(display('zh',label),'zh'),[],file+' / '+label);
   if(file==='effects.mjs')assert.ok(startupKeys.has(label),'effects copy must work before a panel opens: '+label);
  }
 }
 assert.ok(startupKeys.has('钱包标记动效'));
 assert.equal(display('en','钱包标记动效'),'Wallet marker animations');
 assert.equal(display('en','高级提醒'),'Advanced alerts');
});

test('catalog cards, instance headings, favorites and alert outputs localize assembled registry metadata',async()=>{
 const {categoryOf,indicatorAliases,buildIndicatorIndex,matchIndicator}=await import('../src/indicator-picker-model.mjs');
 const defs=await loadBuiltinIndicators();await loadIndicatorMessages();
 for(const entry of buildIndicatorIndex(defs)){
  const d=entry.def,pane=d.pane==='overlay'?'主图叠加':'独立窗格';
  const rows=[d.category,categoryOf(d),d.shortName,d.description,d.name+' · '+pane,(d.shortName||d.name)+' · '+pane,
   '收藏 '+d.name,pane+' · '+(d.inputs.map(i=>i.label+' '+i.default).join(' / ')||'无参数'),
   ...d.outputs.map(o=>d.name+' · '+o.label)];
  for(const row of rows.filter(Boolean))assert.deepEqual(leakedCopy(display('en',row),'en'),[],d.id+' / '+row);
  for(const alias of indicatorAliases[d.id]||[])assert.ok(Number.isFinite(matchIndicator(entry,alias)),alias);
 }
 assert.doesNotMatch(await source('src/indicator-picker.mjs'),/\.aliases\b|indicatorAliases/);
 assert.equal(display('en','ZigZag · 收盘反转 · 主图叠加'),display('en','ZigZag · 收盘反转')+' · Overlay');
});

test('wallet and alert controls translate their own captions while preserving literal user labels',async()=>{
 assert.equal(display('en','隐藏地址与恢复'),'Hidden addresses and restore');
 assert.equal(display('en','恢复地址头像 保存'),'Restore wallet avatar 保存');
 assert.equal(display('en','稍后 15 分钟'),'Snooze for 15 minutes');
 const core=await source('src/ui-i18n.mjs');
 const excluded=core.match(/const raw='([^']+)'/)[1].split(',');
 assert.ok(!excluded.includes('#hidden-wallets')&&!excluded.includes('#alert-list .alert-row'));
 for(const selector of ['#hidden-wallets button span','.wallet-identity','.script-alert-row p'])assert.ok(excluded.includes(selector));
 for(const text of ['模拟回测 · 信号当根收盘成交；末根强制平仓 · ','入场 UTC ↑','完成 12 组 · worker',' · fast=8 · 滑点 2 bps','结果相同 · 3 · 无盈利组合'])
  assert.deepEqual(leakedCopy(display('en',text),'en'),[],text);
});

test('localized panel copy handles real interval chips, sweep cells, wallet totals and picker fallback summaries',async()=>{
 const {intervalChips,formatStale}=await import('../src/crypto-status.mjs');
 const {flowReadout}=await import('../src/wallet-flow-view.mjs');
 const {heatmapCell,heatmapScale}=await import('../src/backtest-heatmap.mjs');
 const picker=await source('src/indicator-picker.mjs');
 const labels=Array.from(picker.match(/const descriptions=\{([^}]+)/)[1].matchAll(/:'([^']+)'/g),m=>m[1]);
 for(const info of [{},{intervals:['1s','1m'],capabilities:{subMinute:true},intervalSources:{'1s':'native','1m':'aggregated'}}]){
  for(const chip of intervalChips(info))labels.push(chip.title+' · '+chip.source);
 }
 labels.push(formatStale(12000));
 const data={net:[42],buys:[2],sells:[1],cumulative:[42],unknown:[1]};
 for(const compact of [false,true])for(const index of [null,0])labels.push(flowReadout(data,0,1,index,'USD',String,compact));
 for(const cell of [{valid:false,reason:'EMA_CROSS 需要 fast < slow'},{stats:{tradeCount:0,netProfit:0}},{stats:{tradeCount:2,netProfit:-3}}]){
  labels.push(heatmapCell(cell,String).title,heatmapScale([cell]).note);
 }
 for(const label of labels)assert.deepEqual(leakedCopy(display('en',label),'en'),[],label);
});

test('panel source literals resolve directly or in a complete localized message',async()=>{
 const files=['appearance.js','appearance-dialog.mjs','appearance-sheet.mjs','avatar-preferences.mjs',
  'wallet-detail-ui.mjs','wallet-flow-view.mjs','wallet-flow-controls.mjs','alert-dialog.mjs','alert-list-view.mjs',
  'alert-runtime.mjs','alert-advanced.mjs','alert-options.mjs','script-alert-ui.mjs',
  'backtest-panel.mjs','backtest-trade-table.mjs','backtest-heatmap.mjs','crypto-status.mjs','crypto-workspace.mjs'];
 // These are full messages at concatenation sites. A fragment is covered only if
 // this test also proves that the assembled caption resolves in English.
 const {TAB_NOTE}=await import('../src/alert-options.mjs');
 const frames=['恢复地址头像 Alice','3 个钱包 · 12 笔成交','4 根 K 线','2 笔同向成交合并',
  '可见区间 净 10 USD · 买2/卖1 · 总计 Σ 10 · 1笔未估值','本根 净 1 ETH · 买1/卖0 · 总Σ3',
  TAB_NOTE+'。手机请保持屏幕唤醒；锁屏和后台可能暂停。',TAB_NOTE+'。手机请保持唤醒。',
  '图上 RSI (14) · 值','稍后 5 分钟','提醒条件 12.5','创建 12:25 UTC','删除提醒 12.5',
  'ETH 上穿 12 · 现价 13','5 笔模拟交易','fast=3 · 每单费用 3 · 每侧费率 2 bps · 滑点 1 bps',
  '无效组合 · EMA_CROSS 需要 fast < slow','数据停滞 15s'];
 for(const row of frames)assert.deepEqual(leakedCopy(display('en',row),'en'),[],row);
 for(const file of files){
  const code=await source('src/'+file);
  for(const m of code.matchAll(/(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g)){
   const text=m[2].trim();
   if(!/\p{Script=Han}/u.test(text)||!leakedCopy(display('en',text),'en').length)continue;
   assert.ok(frames.some(row=>row.includes(text)),file+' / '+text);
  }
 }
});

test('chart canvas text uses the active language, including indirect paper and drawing labels',async()=>{
 const {readdir}=await import('node:fs/promises');
 const dir=new URL('../src/',import.meta.url);
 for(const file of (await readdir(dir)).filter(name=>/\.(js|mjs)$/.test(name))){
  const code=await source('src/'+file);
  // Only inspect the expression for the label. A condition elsewhere on the
  // same line can legitimately compare an untranslated persistence key.
  for(const hit of code.matchAll(/\b(?:fillText|drawText)\(\s*([^,\n]+)/g)){
   const expr=hit[1];
   for(const [,label] of expr.matchAll(/['"]([^'"]*\p{Script=Han}[^'"]*)['"]/gu)){
    assert.match(expr,/localLabel\(/,file+' / '+expr);
    assert.deepEqual(leakedCopy(display('en',label),'en'),[],label);
   }
  }
 }
 for(const label of ['无早于 12:34 的数据','钱包流 · 全部','OHLC估算 POC 123.55 · VA70%',
  '模拟强平 123.45','买 限价 12.34 · 0.5 ETH','多 1 ETH +0.25 USD (2.50%)',
  '回归趋势 · 需至少3根K线','收盘最大回撤 -1.00% · -2.00','时间周期弧 · 10m','矩形整理 · 水平匹配']){
  assert.deepEqual(leakedCopy(display('en',label),'en'),[],label);
 }
 const {extraGeometry}=await import('../src/drawing-longtail.mjs');
 const store=createLocale({navigator:{language:'en'}}),v={x:Number,y:Number,width:200,top:0,bottom:180,localLabel:s=>display(store.current,s)};
 const row=['注释框',[1,10],[50,60],null,{}];
 assert.equal(extraGeometry(row,v).texts[0][0],'Double-click to edit note');
 store.set('zh');assert.equal(extraGeometry(row,v).texts[0][0],'双击编辑注释');
 store.set('en');row[4].text='样本不足';assert.equal(extraGeometry(row,v).texts[0][0],'样本不足');
});

test('light and dark schemes use visibly different plotted surfaces across the workspace themes',async()=>{
 const {contrastReport,contrast}=await import('../tools/contrast-report.mjs');
 const rows=contrastReport().filter(r=>r.ink==='axis'&&r.surface==='panel'&&r.colors==='default');
 for(const light of rows.filter(r=>r.scheme==='light')){
  const dark=rows.find(r=>r.theme===light.theme&&r.scheme==='dark');
  assert.ok(contrast(dark.bg,light.bg)>7);assert.ok(light.pass&&dark.pass);
 }
});

test('wallet and built-in output legends have English copy before a panel opens',async()=>{
 for(const def of await loadBuiltinIndicators())for(const output of def.outputs){
  if(/\p{Script=Han}/u.test(output.label))assert.ok(startupKeys.has(output.label),output.label);
 }
 for(const key of ['{period} 净 {metric}','买{n}/卖{m}','总Σ{raw}','{n}笔未估值','钱包流','全部'])assert.ok(startupKeys.has(key),key);
});

test('editor compatibility states, saved names and multi-pane gaps retain their meaning in both languages',async()=>{
 const pane=await source('src/ui-i18n.mjs'),raw=pane.match(/const raw='([^']+)'/)[1].split(',');
 for(const selector of ['.pine-report-host','.script-status','.script-saved>*','.watchlist-import-preview'])assert.ok(!raw.includes(selector));
 assert.match(pane,/#history-note/);
 const banner='Pine COMPAT · 兼容子集可运行 · 非完整 Pine / 不隶属 TradingView';
 assert.equal(display('en',banner),'Pine-compatible subset; not full Pine and not TradingView');
 for(const text of [banner,banner.replace('兼容子集可运行','部分可运行：请阅读跳过/近似报告'),
  banner.replace('兼容子集可运行','无法安全运行；源码完整保留'),'已计算 · EMA 12',
  '兼容性报告 · 拒绝运行 · 错误 2 / 警告 1 / 信息 0','跳转到 15 行 7 列','部分时段无成交 · 5 段数据缺口',
  '12 条 · 重复 3 · 未映射 1','已导入 · 4 总条目 · 未映射 2','已导出全部 3 条；CSV 已转义公式前缀']){
  for(const lang of ['en','zh'])assert.deepEqual(leakedCopy(display(lang,text),lang),[],text);
 }
 assert.equal(display('en','已计算 · 保存 · 部分兼容（见报告）'),'Computed · 保存 · Partial compatibility (see report)');
 const {mountPineReport}=await import('../src/pine-report-ui.mjs'),{createCountingDOM}=await import('../tools/dom-count.mjs');
 const {doc}=createCountingDOM([],()=>({})),report=mountPineReport({container:doc.body,api:{},textarea:{}});
 report.show({mode:'pine-compat',canRun:true,unsupported:[],infos:[]});
 assert.equal(display('en',doc.body.querySelector('.pine-compat-banner').textContent),display('en',banner));
 report.destroy();
});

test('paper ticket translates actual risk preview, fee breakdown, order controls and validation errors',async()=>{
 const {mountPaperUI}=await import('../src/paper-ui.mjs'),{createPaperEngine}=await import('../src/paper-engine.mjs');
 const {createCountingDOM}=await import('../tools/dom-count.mjs'),{doc}=createCountingDOM([],()=>({}));
 const win=doc.defaultView,body=doc.createElement('section');body.className='lumen-workspace';doc.body.append(body);
 Object.getPrototypeOf(body).show=function(){this.open=true;};win.ResizeObserver=class{observe(){}disconnect(){}};
 const engine=createPaperEngine();engine.baseline({time:0,open:99,close:100,high:100,low:98,volume:2});
 const element=doc.createElement('div');element.clientWidth=1440;element.clientHeight=900;
 const ui=mountPaperUI({chart:{element,info:{symbol:'ETH',priceScale:100}},root:doc,engine,changed(){},undo(){}});
 try{
  ui.open();const panel=body.querySelector('.paper-dialog');
  const field=label=>panel.querySelector('[aria-label="'+label+'"]');
  field('止损 SL').value='95';field('杠杆').value='2';field('杠杆').oninput();
  assert.match(display('en',panel.querySelector('.paper-risk').textContent),/Quantity .*Notional .*Margin .*\nMaximum loss at stop .*Target profit/);
  assert.match(display('en',panel.querySelector('.paper-cost').textContent),/Estimate · Fill .*Taker fee .*Total margin\/cost .*Liquidation/);
  const {paperLabels}=await import('../src/paper-locale.mjs');
  for(const text of [...Object.values(paperLabels()),'Paper trading / 模拟交易',panel.querySelector('.paper-notice').textContent,
   panel.querySelector('.paper-view').textContent,...panel.querySelectorAll('button').map(b=>b.textContent)]){
   for(const lang of ['en','zh'])assert.deepEqual(leakedCopy(display(lang,text),lang),[],text);
  }
  field('数量/金额').value='0';field('数量/金额').oninput();
  assert.match(display('en',panel.querySelector('.paper-risk').textContent),/positive size/);
  const math=await source('src/paper-math.mjs');
  for(const hit of math.matchAll(/throw (?:RangeError|TypeError)\('([^']*\p{Script=Han}[^']*)'/gu)){
   const text=hit[1].endsWith(' ')?hit[1]+'0.01':hit[1];assert.deepEqual(leakedCopy(display('en',text),'en'),[],text);
  }
 }finally{ui.destroy();}
});

test('provider controls, plan notices and statuses resolve in the same locale as the chart',async()=>{
 const {extendMessages,localeFor}=await import('../src/ui-i18n.mjs');
 const {rows}=await import('../src/market-providers/messages.mjs');
 const {PROVIDERS,ASSET_NAMES,marketError,errorText}=await import('../src/market-providers/policy.mjs');
 extendMessages(rows);
 for(const row of rows.split('\n')){
  const [key,english,chinese=key]=row.split('|');
  assert.deepEqual(slots(english),slots(chinese),key);
  for(const lang of ['en','zh'])assert.deepEqual(leakedCopy(display(lang,key).replace(/\{\w+\}/g,''),lang),[],key);
 }
 const labels=Object.values(PROVIDERS).map(p=>p.notice).concat(Object.values(ASSET_NAMES));
 for(const hit of (await source('src/market-providers/ui.mjs')).matchAll(/(?:el\('[\w-]+',|row\(|input\(|select\(|setAttribute\('aria-label',)\s*'([^']+)'(?=\s*[,\)])/g))labels.push(hit[1]);
 for(const code of ['AUTH','PREMIUM','QUOTA','RATE','NETWORK','NO_OHLC','DATA','INTERVAL','ABORT','LIMIT','HISTORY_MISMATCH','CONFIG']){
  labels.push(errorText(marketError(code,'twelve',{retryAt:5000}),0).replace('：',' · '));
 }
 labels.push('Twelve Data key 已保存到本机','120 根真实K线 · Twelve Data · 无插值；休市按实际K线压缩',
  '行2:时间或OHLCV数值无效（未填充/插值）','外汇 · 延迟','Lumen · 跨资产行情');
 for(const value of labels)assert.deepEqual(leakedCopy(display('en',value),'en'),[],value);
 const win={navigator:{language:'zh-CN'}},shared=localeFor(win);
 const standalone=(await import('../src/ui-i18n.mjs?standalone')).localeFor(win);
 assert.equal(standalone,shared);let received;const off=standalone.subscribe(lang=>{received=lang;});
 shared.set('en');assert.equal(received,'en');off();
});
