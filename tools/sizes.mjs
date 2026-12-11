import {buildReportPath} from './first-chart-bytes.mjs';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const packageRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..'),root=resolve(process.env.LUMEN_ROOT||packageRoot),output=resolve(packageRoot,process.env.LUMEN_SIZE_OUT||'tools/size-results.json');
if(relative(packageRoot,output).startsWith('..'))throw Error('LUMEN_SIZE_OUT must stay inside the working package');
const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')),rows=[];
const organized=existsSync(resolve(root,'dist/direct.mjs'));
const runtimeDir=organized?resolve(root,'dist'):root;
function asset(name){
 if(name==='index.html'&&existsSync(resolve(runtimeDir,name)))return resolve(runtimeDir,name);
 if(!organized)return resolve(root,name);
 if(name.startsWith('direct'))return resolve(runtimeDir,name);
 if(['lumen.mjs','lumen-element.mjs','sdk.mjs','watchlist.mjs'].includes(name))return resolve(root,'lib',name);
 return resolve(root,name);
}
function measure(name,bytes,note=''){rows.push({name,rawBytes:bytes.length,gzipBytes:gzipSync(bytes,{level:9}).length,note});}
for(const name of ['direct.mjs','direct.dev.mjs','lumen.mjs','lumen-element.mjs','sdk.mjs','index.html']){try{measure(name,await readFile(asset(name)),name==='index.html'?'Whole document; includes inline JS/CSS and embedded WASM':'Entry file only; relative imports are additional files');}catch(error){if(error.code!=='ENOENT')throw error;rows.push({name,missing:true});}}
const html=await readFile(asset('index.html'),'utf8'),scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(s=>s.trim());
measure('index.html inline JS',Buffer.from(scripts.join('\n')),'Subset of index.html, not an additional download');
const wasm=[...html.matchAll(/atob\(["']([A-Za-z0-9+/=]+)["']\)/g)].map(m=>Buffer.from(m[1],'base64')).find(b=>b.subarray(0,4).equals(Buffer.from([0,97,115,109])));
if(wasm)measure('WASM embedded in index.html',wasm,'Decoded component; already included in index.html, do not add twice');
else rows.push({name:'WASM embedded in index.html',notDetected:true,note:'No guessed WASM size; inspect this version build format'});
let composition;try{const meta=JSON.parse(await readFile(buildReportPath(root,'bundle-metafile.json'),'utf8'));composition={note:'esbuild contribution estimates from the selected root build; stdin includes concatenated app plus inline CSS/markup, not a separate download',inputs:Object.entries((Object.entries(meta.outputs).find(([name])=>/(?:^|\/)direct\.mjs$/.test(name))||Object.entries(meta.outputs).find(([name])=>!name.endsWith('.map')))[1].inputs).map(([name,r])=>({name,bytesInOutput:r.bytesInOutput})).sort((a,b)=>b.bytesInOutput-a.bytesInOutput)};}catch(error){if(error.code!=='ENOENT')throw error;composition={unavailable:'No matching build metafile in this root; file bytes above remain authoritative'};}
// Sum gzip per file, as separate HTTP responses. Do not gzip-concatenate and
// mistake a cross-file dictionary for actual deployed transfer bytes.
const chunkNames=(await readdir(runtimeDir)).filter(name=>/^direct-(?!dev-)[-a-zA-Z0-9]+\.mjs$/.test(name)).sort(),chunks=[];
const core=await readFile(asset('direct.mjs')),allNames=new Set(['direct.mjs',...chunkNames]),graph=new Map();
for(const name of allNames){const code=await readFile(asset(name),'utf8'),links=[];
 // Generated ESM has only static relative sibling specifiers and import().
 for(const m of code.matchAll(/\bimport(?:[^;\n]*?from)?["']\.\/(direct-[-a-zA-Z0-9]+\.mjs)["']/g))links.push({name:m[1],lazy:false});
 for(const m of code.matchAll(/\bimport\(["']\.\/(direct-[-a-zA-Z0-9]+\.mjs)["']\)/g))links.push({name:m[1],lazy:true});for(const m of code.matchAll(/new URL\(["']\.\/(direct-(?:backtest|script)-worker\.mjs)["']/g))links.push({name:m[1],lazy:true});graph.set(name,links);
}
function visit(name,lazy,seen=new Set()){if(seen.has(name))return seen;if(!allNames.has(name))throw Error('Missing shipped chunk '+name);seen.add(name);for(const link of graph.get(name)||[])if(lazy||!link.lazy)visit(link.name,lazy,seen);return seen;}
const initialNames=visit('direct.mjs',false),totalNames=visit('direct.mjs',true),lazyNames=new Set([...totalNames].filter(name=>!initialNames.has(name)));
for(const name of chunkNames){const data=await readFile(asset(name));chunks.push({name,rawBytes:data.length,gzipBytes:gzipSync(data,{level:9}).length,initial:initialNames.has(name),lazy:lazyNames.has(name)});}
async function sum(names){let rawBytes=0,gzipBytes=0;for(const name of names){const b=await readFile(asset(name));rawBytes+=b.length;gzipBytes+=gzipSync(b,{level:9}).length;}return {files:[...names],rawBytes,gzipBytes};}
const directGraph={note:'gzip level 9 per response, summed. Includes all reachable production chunks; dev builds and unrelated SDK source graphs excluded.',coreEntry:{rawBytes:core.length,gzipBytes:gzipSync(core,{level:9}).length},initial:await sum(initialNames),lazyOnly:await sum(lazyNames),total:await sum(totalNames),unreferencedProductionChunks:chunkNames.filter(name=>!totalNames.has(name)&&name!=='direct-layout.mjs')};
const optionalHost=[];for(const name of ['watchlist.mjs','src/watchlist-launcher.mjs','direct-layout.mjs'])try{await readFile(asset(name));optionalHost.push(name);}catch(error){if(error.code!=='ENOENT')throw error;}
const workspaceNames=allNames.has('direct-layout.mjs')?new Set([...totalNames,...visit('direct-layout.mjs',true)]):totalNames;
const workspaceGraph={note:'Direct API plus complete optional layout graph, deduplicated by emitted file; excludes unbundled host source/example HTML/data.',total:await sum(workspaceNames),lazyOnly:await sum(new Set([...workspaceNames].filter(n=>!initialNames.has(n))))};
const featureSet={note:'Complete direct API graph plus the optional host watchlist/launcher and grid layout; excludes example HTML/data, dev builds and legacy SDK/element wrappers.',optionalHost:await sum(optionalHost),total:await sum(new Set([...workspaceNames,...optionalHost]))};
let staged=false,quickState=false;try{const entry=await readFile(resolve(root,'src/first-chart-entry.mjs'),'utf8');staged=entry.includes('lumen:workspace');quickState=staged;}catch{}
directGraph.firstChart={...directGraph.initial,note:staged?'Paint-barrier static foundation graph; workspace/assets/appearance/UI hydrate afterwards. Browser loadedAtPaint remains authoritative.':'Default direct mount/first draw with menus closed, no agentBridge option; includes eager assets/shared geometry. Host example bootstraps/data are not included.'};
// Source-inferred scenarios, not browser transfer measurements. exec(getState)
// is a validation action and must not be mislabeled as an eager agent import.
let autoEffects=false;try{autoEffects=(await readFile(resolve(root,'src/effects-loader.mjs'),'utf8')).includes('if(settings.effects||settings.animations)ensure()');}catch{}
const optionalGraph=(base,prefix)=>{const name=chunkNames.find(n=>n.startsWith(prefix));return name?visit(name,false,new Set(base)):new Set(base);};
const defaultFiles=autoEffects?optionalGraph(initialNames,'direct-effects-'):initialNames;
const firstPaintScenarios={note:'Code-inferred fresh history chart, no saved preferences, no trades/gestures/API commands. Per-file gzip9 sum; external benchmark network lists remain authoritative.',defaultHistory:await sum(defaultFiles),extrasOffWithAppearance:await sum(staged?initialNames:optionalGraph(initialNames,'direct-chart-appearance-')),afterGetStateValidation:await sum(quickState?defaultFiles:optionalGraph(defaultFiles,'direct-agent-commands-')),withVisibleWallets:await sum(optionalGraph(initialNames,'direct-effects-')),effectsAutoloadsOnFirstFrame:autoEffects};
const bridgeChunk=chunkNames.find(name=>name.startsWith('direct-agent-bridge-'));directGraph.firstChartWithAgentBridge=staged?await sum(initialNames):bridgeChunk?await sum(visit(bridgeChunk,false,new Set(initialNames))):null;
const report={stagedPaintBoundary:staged,composition,root:root.split("/").pop(),version:pkg.version,measuredAt:new Date().toISOString(),compression:'node:zlib gzip level 9',note:'Individual entries/components. Inline JS/WASM already belong to index.html. Default first-chart, complete direct graph and host optional feature totals are distinct.',entries:rows,chunks,firstPaintScenarios,directGraph,workspaceGraph,featureSet};
await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(report,null,2)+'\n');console.table(rows);console.table(chunks);console.table(['coreEntry','firstChart','lazyOnly','total'].map(name=>({name,rawBytes:directGraph[name].rawBytes,gzipBytes:directGraph[name].gzipBytes})));console.log('Complete feature set incl watchlist:',featureSet.total);console.table(Object.entries(firstPaintScenarios).filter(([,v])=>v?.gzipBytes).map(([name,v])=>({name,rawBytes:v.rawBytes,gzipBytes:v.gzipBytes})));console.log('Results: '+output);
