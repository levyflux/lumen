import {buildReportPath} from './first-chart-bytes.mjs';
// Read-only attribution. Output remains in the working package, even for backups.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {build,transform} from './esbuild-proxy.mjs';
const packageRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..'),root=resolve(process.env.LUMEN_ROOT||packageRoot),out=resolve(packageRoot,process.env.LUMEN_BREAKDOWN_OUT||'tools/size-breakdown.json');
if(relative(packageRoot,out).startsWith('..'))throw Error('Output must stay in working package');
const corePath=(await import('node:fs')).existsSync(resolve(root,'dist/direct.mjs'))?'dist/direct.mjs':'direct.mjs';
const read=p=>readFile(resolve(root,p),'utf8');
const script=await read('scripts/bundle.mjs'),template=await read('src/page.html'),css=await read('src/style.css'),notices=await read('THIRD_PARTY_NOTICES.txt');
const {isolateWorkspaceCSS,workspaceMarkup}=await import(pathToFileURL(resolve(root,'scripts/workspace-template.mjs')).href),isolated=isolateWorkspaceCSS(css);
const minCSS=async s=>(await transform(s,{loader:'css',minify:true})).code;
let analysis;
// rc.13 writes maps from the actual production build. Older roots are rebuilt
// with the identical rc.11/12 pipeline, in memory only, retaining source ranges.
try{analysis=JSON.parse(await readFile(buildReportPath(root,'build-analysis.json'),'utf8'));if(analysis.artifactSha256!==createHash('sha256').update(await readFile(resolve(root,corePath))).digest('hex'))analysis=null;}catch(error){if(error.code!=='ENOENT')throw error;}
if(!analysis){
 const names=[...script.match(/const sources=\[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 const prefix=script.slice(script.indexOf('const core=['),script.indexOf('...await Promise.all(sources')),imports=[...prefix.matchAll(/"(import [^"\n]+)"/g)].map(m=>m[1]);
 const parts=[{name:'build/imports',code:imports.join('\n')},...await Promise.all(names.map(async name=>({name:'src/'+name,code:await read('src/'+name)}))),{name:'src/direct-entry.js',code:await read('src/direct-entry.js')}];
 let cursor=0;const ranges=parts.map(part=>{const start=cursor;cursor+=part.code.split('\n').length;return {name:part.name,start,end:cursor};});
 const contents=parts.map(p=>p.code).join('\n'),markup=workspaceMarkup(template).replace(/^[ \t]+/gm,''),defs={__DIRECT_ONLY__:'true',__WORKSPACE_HTML__:JSON.stringify('<style>'+await minCSS(isolated.css)+'</style>'+markup),__WORKSPACE_CSS__:JSON.stringify(await minCSS(isolated.hostCSS)),__WORKSPACE_LAYOUT__:JSON.stringify(isolated.layout)};
 const built=await build({stdin:{contents,resolveDir:resolve(root,'src')},bundle:true,minify:true,format:'esm',target:'es2022',write:false,legalComments:'none',charset:'utf8',metafile:true,sourcemap:'external',outfile:resolve(root,'direct.mjs'),define:defs,banner:{js:'/*\n'+notices+'\n*/'}});
 const code=built.outputFiles.find(f=>f.path.endsWith('/direct.mjs')).text,map=JSON.parse(built.outputFiles.find(f=>f.path.endsWith('.map')).text);
 analysis={outputs:[{name:'direct.mjs',code,map}],ranges,metafile:built.metafile,artifactSha256:createHash('sha256').update(code).digest('hex'),method:'identical read-only rc.11/12 in-memory rebuild'};
}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',counts=new Map();
const rawAdd=(name,text)=>counts.set(name,(counts.get(name)||0)+Buffer.byteLength(text));
function htmlAdd(text){let last=0;for(const m of text.matchAll(/<svg\b[\s\S]*?<\/svg>/g)){rawAdd('inline/HTML template',text.slice(last,m.index));rawAdd('inline/SVG template',m[0]);last=m.index+m[0].length;}rawAdd('inline/HTML template',text.slice(last));}
const inlineParts=[];
function add(name,text){if(name==='inline/CSS+HTML template')inlineParts.push(text);else rawAdd(name,text);}

function decode(token){const values=[];let value=0,shift=0;for(const c of token){const n=alphabet.indexOf(c);value|=(n&31)<<shift;if(n&32)shift+=5;else{values.push(value&1?-(value>>1):value>>1);value=0;shift=0;}}return values;}
for(const output of analysis.outputs){
 const lines=output.code.split('\n'),map=output.map,sourceLines=map.sourcesContent.map(text=>text.split('\n'));let source=0,originalLine=0,originalColumn=0;
 const owner=(index,line,column)=>{
  const name=map.sources[index];if(!name)return 'build/unmapped';
  if(name.includes('inline/workspace-assets')){const text=sourceLines[index][line]||'',cssAt=text.indexOf(';export const css='),layoutAt=text.indexOf(';export const layout=');if(column<cssAt)return 'inline/CSS+HTML template';if(column<layoutAt)return 'inline/host CSS';return 'inline/layout metadata';}
  if(name.includes('__WORKSPACE_HTML__'))return 'inline/CSS+HTML template';
  if(name.includes('__WORKSPACE_CSS__'))return 'inline/host CSS';
  if(name.includes('__WORKSPACE_LAYOUT__'))return 'inline/layout metadata';
  if(name.endsWith('<stdin>')){
   const text=sourceLines[index]?.[line]||'',near=text.slice(column,column+40);
   if(near.startsWith('__WORKSPACE_HTML__'))return 'inline/CSS+HTML template';if(near.startsWith('__WORKSPACE_CSS__'))return 'inline/host CSS';
   return analysis.ranges.find(r=>line>=r.start&&line<r.end)?.name||'build/entry';
  }
  const at=name.lastIndexOf('/src/');return at>=0?name.slice(at+1):name.replace(/^\.\.\//,'');
 };
 const mapped=map.mappings.split(';');
 for(let line=0;line<lines.length;line++){
  let column=0,last=0,lastOwner='build/unmapped';
  for(const token of (mapped[line]||'').split(',').filter(Boolean)){
   const fields=decode(token);column+=fields[0];add(lastOwner,lines[line].slice(last,column));
   if(fields.length>=4){source+=fields[1];originalLine+=fields[2];originalColumn+=fields[3];lastOwner=owner(source,originalLine,originalColumn);}else lastOwner='build/unmapped';last=column;
  }
  add(lastOwner,lines[line].slice(last));if(line<lines.length-1)add('build/unmapped','\n');
 }
}
const inline=inlineParts.join(''),cssStart=inline.indexOf('<style>'),cssEnd=inline.indexOf('</style>');
if(cssStart>=0&&cssEnd>=cssStart){rawAdd('inline/CSS',inline.slice(cssStart+7,cssEnd));htmlAdd(inline.slice(0,cssStart+7)+inline.slice(cssEnd));}else rawAdd('inline/CSS+HTML template',inline);
const artifact=await readFile(resolve(root,corePath)),hash=createHash('sha256').update(artifact).digest('hex'),rows=[...counts].map(([name,bytes])=>({name,attributedBytes:bytes})).sort((a,b)=>b.attributedBytes-a.attributedBytes);
const assets={cssRaw:Buffer.byteLength(css),cssMinified:Buffer.byteLength(await minCSS(isolated.css)),htmlMarkupRaw:Buffer.byteLength(workspaceMarkup(template)),svgMarkupRaw:Buffer.byteLength([...template.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map(m=>m[0]).join('')),fonts:{embeddedBytes:0,note:'system font stacks, no embedded font files'},wasmInDirect:{bytes:0,note:'WASM belongs to standalone index.html, not direct'},note:'Asset subcomponents are explanatory subsets, never added again to attributed totals'};
const standalone=await read((await import('node:fs')).existsSync(resolve(root,'dist/index.html'))?'dist/index.html':'index.html'),wasm=[...standalone.matchAll(/atob\(["']([A-Za-z0-9+/=]+)["']\)/g)].map(m=>({base64Bytes:m[1].length,decoded:Buffer.from(m[1],'base64')})).find(r=>r.decoded.subarray(0,4).equals(Buffer.from([0,97,115,109])));
assets.standaloneWasm=wasm?{base64Bytes:wasm.base64Bytes,decodedBytes:wasm.decoded.length,note:'Subset of index.html, not direct or an extra download'}:null;
if(hash!==analysis.artifactSha256)throw Error('Build analysis does not match direct.mjs; rebuild the working package before attribution. Selected roots are never modified.');
const sourceModules=(await readdir(resolve(root,'src'))).filter(name=>/\.m?js$/.test(name)).map(name=>({name:'src/'+name,attributedBytes:rows.find(row=>row.name==='src/'+name)?.attributedBytes||0,inBuildGraph:Object.keys(analysis.metafile.inputs).some(key=>key==='src/'+name||key.endsWith('/src/'+name))||analysis.ranges.some(r=>r.name==='src/'+name)}));
const report={sourceModules,outputScope:'production entry plus all production lazy/shared chunks; readable dev build excluded',version:JSON.parse(await read('package.json')).version,root,method:'production sourcemap generated-byte attribution; syntax between mappings assigned to preceding owner; source totals are estimates of ownership, not removable/marginal bytes',artifactMatchesAnalysis:hash===analysis.artifactSha256,coreRawBytes:artifact.length,attributedOutputBytes:rows.reduce((n,r)=>n+r.attributedBytes,0),rows,top15:rows.slice(0,15),assets,compiledAssets:analysis.assets,metafile:analysis.metafile};
await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+'\n');console.table(report.top15);console.log('Breakdown: '+out+'; artifact matches: '+report.artifactMatchesAnalysis);
