import {splitWidgetCSS} from './widget-css.mjs';
import {compactChecksCSS} from '../src/compact-checks.mjs';
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import {createHash} from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { basename, join, relative, sep } from 'node:path';
import { build, transform } from 'esbuild';
import {designCSS} from '../src/design-tokens.mjs';
import {iconSVG,ICONS} from '../src/icons.mjs';
import {runtimeNotices} from './runtime-notices.mjs';
import {dedupeCSS,minifyMarkup} from './asset-minify.mjs';
import {isolateWorkspaceCSS,workspaceMarkup} from './workspace-template.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=join(root,'dist');
const outputName=path=>relative(root,path).split(sep).join('/');
await mkdir(join(dist,'.build'),{recursive:true});
const read=path=>readFile(join(root,path),'utf8');
const sources=['legend.js','markers.js','presentation.js','appearance.js','app.js'];
const core=[
  "import {paneExtent,candleExtent} from './pane-extent.mjs';",
  "import {createHistoryPainter} from './history-overview.mjs';",
  "import {createAvatarPreferences} from './avatar-preferences.mjs';",
  "import {fillTradeList} from './trade-list.mjs';",
  "import {mountAppearanceSheet} from './appearance-sheet.mjs';",
  "import {mountStudyChoices} from './study-choices.mjs';",
  "import {createMobileBridge} from './mobile-loader.mjs';",
  "import {mountScriptLauncher} from './script-launcher.mjs';",
  "import {createAppearanceBridge} from './appearance-loader.mjs';",
  "import {loadAvatarImage} from './avatar-image.mjs';",
  "import {createEffectsBridge} from './effects-loader.mjs';",
  "import {deferredBacktest} from './backtest-loader.mjs';",
  "import {downloadChart} from './chart-export.mjs';",
  "import {createWalletDetailUI} from './wallet-detail-ui.mjs';",
  "import {markerTradeLabel,markerAmountVisible} from './marker-label.mjs';",
  "import {snapPixel,pixelWidth,boundaryWeight} from './pixel-grid.mjs';",
  "import {openPlotMenu} from './plot-context.mjs';",
  "import {createMemo,createTextMeasurer,createPlotStyle,observePlotLegend,createUIRectCache} from './render-cache.mjs';",
  "import {createAxisLayoutCache,resolveAxisChips,barCountdown,paintAxisChip,paintAxisChips,majorPriceTick,timeLabelX} from './axis-chips.mjs';",
  "import {numericFont} from './numeric-font.mjs';",
  "import {mountDeferredUI} from './deferred-ui.mjs';",
  "import {mountWalletFlowControls} from './wallet-flow-controls.mjs';",
  "import {paintIdenticon,identiconData} from './identicon.mjs';",
  "import {enablePerf,perfMeasure} from './perf-hooks.mjs';",
  "import {candleColumns,lineSamples,denseWalletBins,createCandleLODCache} from './dense-series.mjs';",
  "import {createWalletFlow} from './wallet-flow.mjs';",
  "import {drawWalletFlow,flowLabel,flowPaneVisible,flowReadout} from './wallet-flow-view.mjs';",
  "import {createOverlayLayer} from './plugin-overlays.mjs';",
  "import {createStudyCache} from './deferred-studies.mjs';",
  "import {createIndicatorCollection,createIndicatorRunner,listIndicators,hasIndicator,loadBuiltinIndicators,subscribeIndicators,isBuiltinIndicator,markBuiltinIndicator,indicatorDefinition,registerIndicator,unregisterIndicator} from './indicator-registry.mjs';",
  "import {mountIndicatorPicker} from './indicator-picker.mjs';",
  "import {indicatorPaneLayout} from './indicator-layout.mjs';",
  "import {drawIndicator,indicatorExtent,indicatorInk,indicatorTick} from './indicator-renderer.mjs';",
  "import {placeHoverCard} from './hover-card.mjs';",
  "import {mountAlertControls} from './alert-controls.mjs';",
  "import {stackWalletEvents,summarizeWalletEvent,createWalletVisibility,applyMarkerPlacementState} from './wallet-events.mjs';",
  "import {placeMarkers} from './marker-placement.mjs';",
  "import {createProtectedRectRegistry} from './protected-rects.mjs';",
  "import {tradeSource} from './data-validation.mjs';",
  "import {flashNumberChange} from './number-flash.mjs';",
  "import {formatVolume} from './volume-format.mjs';",
  "import {createDecimalPriceFormatter,priceFormatter} from './price-format.mjs';",
  "import {candleProtection} from './candle-protection.mjs';",
  "import {collectCandleProtection,drawPriceSeries,drawAxisTicks,createCandleRenderer,drawCandles,drawStepArea,stepSamples,axisLabelVisible,fundingScale,fundingReadout,drawFundingStep,zoomWindow,panWindow,rangeWindow,fundingTick,timeAxisTicks,priceAxisTicks} from './chart-series.mjs';",
  "import {constrainPoint,magnetPoint,isPosition,initialPosition,positionSize,timeAtFraction,createCoordinateMap,DRAWING_COLORS} from './drawing-model.mjs';",
  "import {renderDrawingLayer,loadDrawingTools} from './drawing-renderer.mjs';",
  "import {createDrawingBook,findDrawing,fibLevels} from './drawings.mjs';",
  ...await Promise.all(sources.map(name=>read('src/'+name)))
].join('\n');
let [template,css,notices,standalone,direct,wasm]=await Promise.all([
  read('src/page.html'),read('src/style.css'),read('THIRD_PARTY_NOTICES.txt'),
  read('src/standalone.js'),read('src/direct-entry.js'),readFile(process.argv[2])
]);
// Generate both host and standalone tokens from one authored source.
css+='\n'+compactChecksCSS;
css=css.replace(/:root\s*\{/,':root{'+designCSS().slice(6,-1)+';');
await writeFile(join(dist,'design-tokens.css'),designCSS()+'\n');
const toolIcons={'平移':'cursor','趋势线':'trendline','水平线':'horizontal','射线':'ray','矩形':'rectangle','多头仓位':'position','空头仓位':'position','测量':'measure','删除全部绘图':'trash','撤销':'undo','重做':'redo','钱包标记':'eye','指标':'indicators','外观':'settings','图表设置':'settings','在十字线价格设提醒':'alert'};
template=template.replace(/(<button\b[^>]*aria-label="([^"]+)"[^>]*>)([\s\S]*?)(<\/button>)/g,(all,open,label,body,close)=>toolIcons[label]?open+(body.includes('<svg')?body.replace(/<svg[\s\S]*?<\/svg>/,iconSVG(toolIcons[label])):iconSVG(toolIcons[label]))+close:all);
for(const [id,name]of Object.entries({'icon-indicator':'indicators','icon-appearance':'settings','icon-undo':'undo','icon-redo':'redo','icon-candle':'candle','icon-chevron':'chevron','icon-close':'close'}))template=template.replace(new RegExp('<symbol id="'+id+'"[\\s\\S]*?<\\/symbol>'),'<symbol id="'+id+'" viewBox="0 0 24 24"><path d="'+ICONS[name]+'"/></symbol>');
const minifyCSS=async source=>(await transform(source,{loader:'css',minify:true})).code;
const optimized=dedupeCSS(css);
const isolated=isolateWorkspaceCSS(optimized.css);
const splitCSS=splitWidgetCSS(isolated.css.replace(/\.lumen-workspace\b/g,'.lw'));
await writeFile(join(root,'dist/deferred-widget-css.mjs'),'// Generated from src/style.css by scripts/bundle.mjs.\nexport const css='+JSON.stringify(await minifyCSS(splitCSS.deferred))+';\n');
// These selectors style only nodes created by the optional marker renderer.
const markerCSS=splitWidgetCSS(splitCSS.hot,s=>/\.trade-(?:marker|avatar|side-badge)(?![\w-])/.test(s)&&!s.includes('.trade-value-label'));
const markerRules=await minifyCSS(markerCSS.deferred);
const innerCSS=await minifyCSS(markerCSS.hot),hostCSS=await minifyCSS(isolated.hostCSS);
// Minify trusted markup before CSS/JS insertion; raw-text assets are untouched.
const compactTemplate=minifyMarkup(template.replace('<style>/*STYLE*/</style>','<lumen-style-placeholder></lumen-style-placeholder>').replace('<script>/*APP*/</script>','<lumen-script-placeholder></lumen-script-placeholder>'))
 .replace('<lumen-style-placeholder></lumen-style-placeholder>','<style>/*STYLE*/</style>').replace('<lumen-script-placeholder></lumen-script-placeholder>','<script>/*APP*/</script>');
// Keep stable panel containers in the shell. Their controls are mounted by
// the same optional module that owns their events and styles.
const drawingFields={};
const shellMarkup=workspaceMarkup(template).replace(/<!--lazy-fields:([\w-]+)-->([\s\S]*?)<!--\/lazy-fields-->/g,(_,id,fields)=>{
  drawingFields[id]=minifyMarkup(fields);
  return '';
});
const layoutDefines={__DIRECT_ONLY__:'true',__WORKSPACE_HTML__:JSON.stringify('<style>'+innerCSS+'</style>'+minifyMarkup(shellMarkup.replace('class="lumen-workspace ', 'class="lumen-workspace lw '))),__WORKSPACE_CSS__:JSON.stringify(hostCSS)};
// These imports are used only by inline standalone tools. The direct build
// imports their owning features on demand (including the trade-marker layer).
const standaloneImports=new Set(['stackWalletEvents','createHistoryPainter','createAvatarPreferences','fillTradeList','mountAppearanceSheet','mountStudyChoices','openPlotMenu','loadAvatarImage','downloadChart','createWalletDetailUI','mountIndicatorPicker','mountWalletFlowControls','placeMarkers','placeHoverCard','markerTradeLabel']);
const directCore=core.replace(/^import \{(\w+)[^\n]*\n/gm,(line,first)=>standaloneImports.has(first)?'':line.replace("from './alert-controls.mjs'","from './alert-runtime.mjs'"));
const header=directCore.slice(0,directCore.indexOf(await read('src/'+sources[0])));
let cursor=header.split('\n').length-1;const ranges=[{name:'build/imports',start:0,end:cursor}];
for(const name of [...sources,'direct-entry.js']){const code=name==='direct-entry.js'?direct:await read('src/'+name),start=cursor;cursor+=code.split('\n').length;ranges.push({name:'src/'+name,start,end:cursor});}
async function bundle(entry,format,options={}){
 return build({stdin:{contents:(format==='esm'?directCore:core)+'\n'+(format==='esm'?"import {html as __WORKSPACE_HTML__,css as __WORKSPACE_CSS__,layout as __WORKSPACE_LAYOUT__} from './direct-assets.mjs';\n"+entry:entry.replaceAll('__WORKSPACE_LAYOUT__',JSON.stringify(isolated.layout))),resolveDir:join(root,'src')},bundle:true,minifyIdentifiers:true,minifyWhitespace:true,minifySyntax:true,metafile:true,format,target:'es2022',write:false,legalComments:'none',charset:'utf8',...options});
}
const standaloneBuild=await bundle(standalone.replace('WASM_BASE64',wasm.toString('base64')),'iife',{define:{__DIRECT_ONLY__:'false'}});
const js=standaloneBuild.outputFiles[0].text,fullCSS=await minifyCSS(optimized.css+'\n'+await read('src/standalone.css'));
const html=compactTemplate.replace('/*STYLE*/',()=>fullCSS).replace('/*APP*/',()=>js.replace(/<\/script/gi,'<\\/script')).replace('</head>',()=>'<!--\n'+runtimeNotices(notices,standaloneBuild.metafile)+'\n-->\n</head>');
// The complete workspace is a post-paint dynamic entry. Do not turn this back
// into a static import: asset/style/parser costs are intentionally after paint.
const workspaceSource=directCore+"\nimport {html as __WORKSPACE_HTML__,css as __WORKSPACE_CSS__,layout as __WORKSPACE_LAYOUT__} from './direct-assets.mjs';\n"+direct;
// markers.js also runs as a classic script in the standalone build. Give its
// split ESM entry just its actual dependencies, using the same renderer source.
const markerImports=[
 "import {identiconData,paintIdenticon} from './identicon.mjs';",
 "import {markerTradeLabel,markerAmountVisible} from './marker-label.mjs';",
 "import {placeHoverCard} from './hover-card.mjs';",
 "import {placeMarkers} from './marker-placement.mjs';",
 "import {denseWalletBins} from './dense-series.mjs';",
 "import {numericFont} from './numeric-font.mjs';",
 "import {stackWalletEvents,summarizeWalletEvent,applyMarkerPlacementState} from './wallet-events.mjs';",
 "import {tradeSource} from './data-validation.mjs';",
 "import {formatVolume} from './volume-format.mjs';",
 "import {perfMeasure} from './perf-hooks.mjs';"
].join('\n');
const stagedOptions={stdin:{contents:await read('src/first-chart-entry.mjs'),resolveDir:join(root,'src')},plugins:[{name:'post-paint-workspace',setup(b){
 b.onLoad({filter:/[/\\]src[/\\]markers\.js$/},async()=>({contents:markerImports+'\n'+await read('src/markers.js')+'\nexport {createTradeLayer}; export {fillTradeList} from \'./trade-list.mjs\'; export const markerCSS='+JSON.stringify(markerRules),resolveDir:join(root,'src'),loader:'js'}));
 b.onResolve({filter:/^lumen:workspace$/},()=>({path:'workspace',namespace:'post-paint'}));b.onLoad({filter:/.*/,namespace:'post-paint'},()=>({contents:workspaceSource,resolveDir:join(root,'src'),loader:'js'}));}}],bundle:true,minify:true,metafile:true,format:'esm',target:'es2022',write:false,legalComments:'none',charset:'utf8',splitting:true,outdir:dist,entryNames:'direct',chunkNames:'direct-[name]-[hash]',outExtension:{'.js':'.mjs'},sourcemap:'external',define:{__DIRECT_ONLY__:'true',__POSITION_HTML__:JSON.stringify(drawingFields['position-settings']),__SELECTION_HTML__:JSON.stringify(drawingFields['drawing-selection'])},external:['./direct-assets.mjs']};
// Discover cold static dependencies from each build's own chunk graph. Start
// them alongside the workspace after paint, without preloading optional features.
async function buildStaged(options){
 const result=await build(options);
 const outputs=result.metafile.outputs;
 function closure(file,seen=new Set()){
  if(seen.has(file))return seen;
  seen.add(file);
  for(const link of outputs[file].imports){
   if(!link.external&&link.kind==='import-statement')closure(link.path,seen);
  }
  return seen;
 }
 const entry=Object.keys(outputs).find(file=>['<stdin>','src/first-chart-entry.mjs'].includes(outputs[file].entryPoint));
 const workspace=Object.keys(outputs).find(file=>outputs[file].entryPoint==='post-paint:workspace');
 const eager=closure(entry);
 const paths=[...closure(workspace)].filter(file=>file!==workspace&&!eager.has(file));
 // Emit literal specifiers so consumer bundlers can also resolve the imports.
 // A generated footer leaves existing source-map positions intact.
 const file=result.outputFiles.find(file=>basename(file.path)===basename(entry));
 const imports=paths.map(path=>'import('+JSON.stringify('./'+basename(path))+')');
 file.contents=Buffer.from(file.text+'function importWorkspaceDependencies(){return ['+imports.join(',')+']}\n');
 outputs[entry].imports.push(...paths.map(path=>({path,kind:'dynamic-import'})));
 outputs[entry].bytes=file.contents.length;
 return result;
}
// The layout host uses the chart's already-fetched feed and drawing modules.
const production=await buildStaged({...stagedOptions,stdin:undefined,entryNames:'[name]',entryPoints:{
 direct:join(root,'src/first-chart-entry.mjs'),'direct-layout':join(root,'src/layout.mjs')
}});
const featureBuild=await build({entryPoints:{'direct-script-worker':join(root,'src/script-worker.mjs'),'direct-backtest-worker':join(root,'src/backtest-worker.mjs')},bundle:true,splitting:true,chunkNames:'direct-worker-[name]-[hash]',minify:true,format:'esm',target:'es2022',write:false,outdir:dist,outExtension:{'.js':'.mjs'},sourcemap:'external',metafile:true,legalComments:'none',charset:'utf8'});
const development=await buildStaged({...stagedOptions,entryNames:'direct.dev',chunkNames:'direct-dev-[name]-[hash]',minify:false,keepNames:true,banner:{js:'/* Readable contributor build; production uses direct.mjs. */'}});
const main=production.outputFiles.find(file=>basename(file.path)==='direct.mjs');
const selectedNotices=runtimeNotices(notices,production.metafile);
const notice=selectedNotices?'/*\n'+selectedNotices+'\n*/\n':'';
// Prefix after bundling, shifting the entry source map by exactly these lines.
const mainMap=JSON.parse(production.outputFiles.find(f=>f.path===main.path+'.map').text);mainMap.mappings=';'.repeat(notice.split('\n').length-1)+mainMap.mappings;
const mainCode=notice+main.text;
const outputs=production.outputFiles.filter(file=>file.path.endsWith('.mjs')).map(file=>({name:outputName(file.path),code:file===main?mainCode:file.text,map:file===main?mainMap:JSON.parse(production.outputFiles.find(map=>map.path===file.path+'.map').text)}));
const assetSource='export const html='+layoutDefines.__WORKSPACE_HTML__+';export const css='+layoutDefines.__WORKSPACE_CSS__+';export const layout='+JSON.stringify(isolated.layout)+';',assetResult=await transform(assetSource,{loader:'js',minify:true,format:'esm',charset:'utf8',sourcemap:'external',sourcefile:'inline/workspace-assets.js'});
for(const file of featureBuild.outputFiles.filter(f=>f.path.endsWith('.mjs')))outputs.push({name:outputName(file.path),code:file.text,map:JSON.parse(featureBuild.outputFiles.find(f=>f.path===file.path+'.map').text)});
outputs.push({name:'dist/direct-assets.mjs',code:assetResult.code,map:JSON.parse(assetResult.map)});
const files=[{path:join(dist,'direct-assets.mjs'),contents:assetResult.code},
 {path:join(dist,'direct-assets.mjs.map'),contents:assetResult.map},
 ...production.outputFiles,...featureBuild.outputFiles,...development.outputFiles];
const generated=[...files.map(file=>outputName(file.path)),'dist/design-tokens.css','dist/deferred-widget-css.mjs','dist/live.css','dist/index.html'];
// A previous build may predate the manifest location. Only inspect direct
// outputs in this directory; leave Cargo caches and other files alone.
const previous=(await readdir(dist,{withFileTypes:true}))
 .filter(entry=>entry.isFile()&&/^direct(?:\.dev|-[-a-zA-Z0-9]+)?\.mjs(?:\.map)?$/.test(entry.name))
 .map(entry=>'dist/'+entry.name);
await Promise.all(files.map(file=>writeFile(file.path,
 file===main?mainCode:file.path===main.path+'.map'?JSON.stringify(mainMap):file.contents)));
await writeFile(join(dist,'index.html'),html);
for(const name of previous){
 if(!generated.includes(name)){
  await unlink(join(root,name)).catch(error=>{if(error.code!=='ENOENT')throw error;});
 }
}

await writeFile(join(root,'dist/.build/generated-build-files.json'),JSON.stringify(generated,null,2)+'\n');
await writeFile(join(root,'dist/.build/bundle-metafile.json'),JSON.stringify(production.metafile,null,2)+'\n');
await writeFile(join(root,'dist/.build/feature-metafile.json'),JSON.stringify(featureBuild.metafile,null,2)+'\n');
await writeFile(join(root,'dist/.build/build-analysis.json'),JSON.stringify({artifactSha256:createHash('sha256').update(outputs.find(f=>f.name==='dist/direct.mjs').code).digest('hex'),outputs,ranges,metafile:production.metafile,assets:{cssOriginal:Buffer.byteLength(css),cssOptimized:Buffer.byteLength(optimized.css),declarationsRemoved:optimized.removed}},null,2)+'\n');
// Shared authored tokens remain intact; only compiled workspace CSS is deduped.
await writeFile(join(root,'dist/live.css'),css.slice(0,css.indexOf('\nbody[data-theme'))+'\n'+await read('examples/live-markets/live-layout.css'));
