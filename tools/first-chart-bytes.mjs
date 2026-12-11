// Build-graph accounting, NOT a browser timing/loadedAtPaint measurement.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,relative,basename,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
// Historical comparison roots stored build reports alongside their review tools.
export function buildReportPath(root, name) {
 const current = resolve(root, 'dist/.build', name);
 if (resolve(root) === resolve(dirname(fileURLToPath(import.meta.url)), '..') || existsSync(resolve(root, 'dist/index.html')) || existsSync(current)) return current;
 return resolve(root, 'rc7-work', name);
}
export async function firstChartBytes(root=resolve(dirname(fileURLToPath(import.meta.url)),'..')){
 root=resolve(root);const meta=JSON.parse(await readFile(buildReportPath(root,'bundle-metafile.json'),'utf8')),outputs=new Map(Object.entries(meta.outputs).filter(([name])=>!name.endsWith('.map')).map(([name,entry])=>[basename(name),entry]));
 try{const feature=JSON.parse(await readFile(buildReportPath(root,'feature-metafile.json'),'utf8'));for(const [name,row]of Object.entries(feature.outputs))if(!name.endsWith('.map'))outputs.set(basename(name),row);}catch(e){if(e.code!=='ENOENT')throw e;}
 const runtimeDir=Object.keys(meta.outputs).includes('dist/direct.mjs')?resolve(root,'dist'):root;
 async function graph(entry,{dynamic=false}={}){const seen=new Set(),queue=[entry];while(queue.length){const name=queue.shift();if(seen.has(name))continue;seen.add(name);const row=outputs.get(name);if(!row&&name!=='direct-assets.mjs')throw Error('Missing build output '+name);for(const link of row?.imports||[])if(dynamic||link.kind!=='dynamic-import')queue.push(basename(link.path));if(dynamic){const code=await readFile(resolve(runtimeDir,name),'utf8');for(const m of code.matchAll(/new URL\(["']\.\/(direct-(?:backtest|script)-worker\.mjs)["']/g))queue.push(m[1]);}}return seen;}
 async function describe(names){const rows=[];for(const name of [...names].sort()){const bytes=await readFile(resolve(runtimeDir,name));rows.push({file:name,rawBytes:bytes.length,gzipBytes:gzipSync(bytes,{level:9}).length,sourceModules:Object.keys(outputs.get(name)?.inputs||{})});}return {files:rows,rawBytes:rows.reduce((s,r)=>s+r.rawBytes,0),gzipBytes:rows.reduce((s,r)=>s+r.gzipBytes,0)};}
 const eager=await graph('direct.mjs'),workspace=[...outputs].find(([,e])=>Object.keys(e.inputs).includes('post-paint:workspace'))?.[0],all=await graph('direct.mjs',{dynamic:true});
 const hydration=workspace?await graph(workspace):new Set(eager),post=new Set([...hydration].filter(n=>!eager.has(n))),features=new Set([...all].filter(n=>!eager.has(n)&&!post.has(n)));
 const union=(...sets)=>new Set(sets.flatMap(set=>[...set]));
 const visible=union(eager,hydration);
 async function featureClosure(source){
  const name=[...outputs].find(([,row])=>row.entryPoint===source)?.[0];
  if(!name)throw Error('Missing entry point '+source);
  return graph(name);
 }
 const phases={};
 if(workspace){
  const extrasOff=union(visible,await featureClosure('src/chart-appearance.mjs'));
  const defaultRun=union(visible,await featureClosure('src/effects.mjs'));
  for(const [scenario,atUI,afterRun] of [['default',visible,defaultRun],['extrasOff',extrasOff,extrasOff]]){
   phases[scenario]={beforePaint:await describe(eager),beforeVisibleUI:await describe(atUI),
    afterIdle:await describe(atUI),wholeRun:await describe(afterRun)};
  }
 }
 return {phases,method:'Cumulative desktop build graphs. Per-response gzip level 9. Fresh storage, no trades. Extras-off includes the benchmark appearance override. Idle setup alone requires no more JS. Default whole run includes effects triggered by price updates. Browser response arrival and draw times require separate measurement.', root,version:JSON.parse(await readFile(resolve(root,'package.json'),'utf8')).version,core:(await describe(new Set(['direct.mjs']))).files[0],beforePaint:await describe(eager),postPaintWorkspace:await describe(post),afterWorkspaceStatic:await describe(new Set([...eager,...hydration])),otherOptional:await describe(features),totalReachable:await describe(all)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const root=resolve(process.env.LUMEN_ROOT||new URL('../',import.meta.url).pathname),report=await firstChartBytes(root),out=resolve(dirname(fileURLToPath(import.meta.url)),process.env.LUMEN_FIRST_CHART_OUT||'first-chart-bytes.json');if(relative(dirname(fileURLToPath(import.meta.url)),out).startsWith('..'))throw Error('Output must stay inside tools');await writeFile(out,JSON.stringify(report,null,2)+'\n');for(const [scenario,phases] of Object.entries(report.phases)){
  console.log(scenario+' (per-file gzip9, cumulative)');
  for(const [stage,row] of Object.entries(phases)){
   console.log(stage+' '+row.gzipBytes+' B');
   console.table(row.files.map(({file,gzipBytes})=>({file,gzipBytes})));
  }
 }
 console.log('Build graph report: '+out);
}
