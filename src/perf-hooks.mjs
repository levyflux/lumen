// Explicit opt-in only. Durations measure synchronous CPU submission, not GPU
// completion or refresh cadence. Nested phases are inclusive, never additive.
export function createPerfRecorder(clock=()=>performance.now()){
 const samples=new Map(),charts=new Map();
 return {
  measure(name,fn){const start=clock();try{return fn();}finally{let rows=samples.get(name);if(!rows)samples.set(name,rows=[]);rows.push(clock()-start);}},
  reset(){samples.clear();},
  attach(canvas,controls){charts.set(canvas,controls);return ()=>charts.delete(canvas);},
  get charts(){return [...charts.values()];},
  snapshot(){return Object.fromEntries([...samples].map(([name,rows])=>{const sorted=rows.slice().sort((a,b)=>a-b),at=p=>sorted[Math.floor((sorted.length-1)*p)];return [name,{count:rows.length,medianMs:at(.5),p95Ms:at(.95),maxMs:sorted.at(-1),totalMs:rows.reduce((a,b)=>a+b,0)}];}));}
 };
}
export function perfMeasure(name,fn){return globalThis.__lumenPerf?globalThis.__lumenPerf.measure(name,fn):fn();}
export function enablePerf(){
 if(typeof window!=='undefined'&&new URLSearchParams(location.search).get('perf')==='1')return window.__lumenPerf??=createPerfRecorder();
 return null;
}
