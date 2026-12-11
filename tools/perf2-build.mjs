// Rebuilds a selected source tree in memory, never modifies the selected root.
// rc.11 has no profiler hooks: wrap its actual functions, without changing bounds.
import {readFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build,transform} from './esbuild-proxy.mjs';
export function instrumentSource(source,name){
 if(name==='app.js'){
  if(!source.includes('const perf=enablePerf()')){
   source=source.replace('  function draw(){',"  function draw(){return globalThis.__lumenPerf.measure('draw',__perfDraw);}\n  function __perfDraw(){");
   source=source.replace('  observer.observe(canvas);',`  observer.observe(canvas);
  const releasePerf=globalThis.__lumenPerf.attach(canvas,{redraw(){cancelAnimationFrame(frame);frame=0;draw();},pan(delta){pan(end+delta);},zoom(factor){zoom(factor,.5);},view(){return {count,span,end};}});`);
   source=source.replace('disposed=true;overlayLayer.destroy();','releasePerf();disposed=true;overlayLayer.destroy();');
  }
  return source;
 }
 const spec={'markers.js':['render','markers',false],'chart-series.mjs':['drawCandles','candles',true],'indicator-renderer.mjs':['drawIndicator','indicators',true],'wallet-flow-view.mjs':['drawWalletFlow','walletFlow',true],'marker-placement.mjs':['placeMarkers','placement',true]}[name];
 if(!spec||source.includes("perfMeasure('"+spec[1]+"'"))return source;
 const [fn,phase,exported]=spec,needle=(exported?'export ':'')+'function '+fn+'(';
 if(!source.includes(needle))throw Error('Cannot instrument '+name+': '+fn+' not found');
 return source.replace(needle,(exported?'export ':'')+`function ${fn}(...args){return globalThis.__lumenPerf.measure('${phase}',()=>__perf_${fn}(...args));}\nfunction __perf_${fn}(`);
}
export async function buildPerfRoot(root){
 const read=p=>readFile(resolve(root,p),'utf8'),script=await read('scripts/bundle.mjs');
 const sourceList=script.match(/const sources=\[([^\]]+)\]/)?.[1];
 if(!sourceList)throw Error('Unsupported source layout: missing bundle source list');
 const names=[...sourceList.matchAll(/'([^']+)'/g)].map(m=>m[1]);
 const corePrefix=script.slice(script.indexOf('const core=['),script.indexOf('...await Promise.all(sources'));
 const imports=[...corePrefix.matchAll(/"(import [^"\n]+)"/g)].map(m=>m[1]);
 const core=[...imports,...await Promise.all(names.map(async name=>instrumentSource(await read('src/'+name),name)))].join('\n');
 const {isolateWorkspaceCSS,workspaceMarkup}=await import(pathToFileURL(resolve(root,'scripts/workspace-template.mjs')).href);
 const css=isolateWorkspaceCSS(await read('src/style.css')),minify=async s=>(await transform(s,{loader:'css',minify:true})).code;
 const entry=await read('src/direct-entry.js');
 const result=await build({stdin:{contents:core+'\n'+entry,resolveDir:resolve(root,'src')},bundle:true,minify:true,keepNames:true,format:'esm',target:'es2022',write:false,metafile:true,legalComments:'none',define:{__DIRECT_ONLY__:'true',__WORKSPACE_HTML__:JSON.stringify('<style>'+await minify(css.css)+'</style>'+workspaceMarkup(await read('src/page.html'))),__WORKSPACE_CSS__:JSON.stringify(await minify(css.hostCSS)),__WORKSPACE_LAYOUT__:JSON.stringify(css.layout)},plugins:[{name:'read-only-render-instrumentation',setup(build){build.onLoad({filter:/\/(?:chart-series|indicator-renderer|wallet-flow-view|marker-placement)\.mjs$/},async args=>({contents:instrumentSource(await readFile(args.path,'utf8'),basename(args.path)),loader:'js'}));}}]});
 return {code:result.outputFiles[0].text,metafile:result.metafile,mode:'read-only in-memory source build, keepNames=true; exact root view bounds retained'};
}
