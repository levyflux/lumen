import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const embedded = html.match(/atob\((["'])([A-Za-z0-9+/=]+)\1\)/);
if (!embedded) throw new Error('Build index.html before running the WASM benchmark');
const wasm=Buffer.from(embedded[2],'base64');
const {instance}=await WebAssembly.instantiate(wasm);
const api=instance.exports;
const source=Float64Array.from({length:7200*5},(_,i)=>[100,110,90,105,10][i%5]);
const view=new Float64Array(api.memory.buffer,api.buffer(),source.length);
const times=[];
for(let i=0;i<1100;i++){
  const start=performance.now();
  view.set(source);
  const count=api.aggregate(7200,15);
  const elapsed=performance.now()-start;
  if(count!==480||view[4]!==150)throw Error('aggregate mismatch');
  if(i>=100)times.push(elapsed);
}
times.sort((a,b)=>a-b);
console.log({node:process.version,platform:process.platform,arch:process.arch,htmlBytes:Buffer.byteLength(html),gzipBytes:gzipSync(html).length,p95Milliseconds:times[949]});
