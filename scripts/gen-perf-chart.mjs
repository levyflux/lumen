// Rebuild the rc.48 comparison from the archived desktop cells or an original run.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=new URL('../docs/perf/',import.meta.url);
const subset='rc48-desktop-cvm.jsonl';
const engines=['lwc','lumen-def@rc48','lumen-min@rc48'],counts=[10000,100000,1000000];
const labels=['TradingView Lightweight Charts 5.3.0','Lumen rc.48 default','Lumen rc.48 extras off'];
const sha=data=>createHash('sha256').update(data).digest('hex');
const lines=data=>data.trim().split(/\r?\n/).map(line=>JSON.parse(line));
const selected=r=>engines.includes(r.engine)&&counts.includes(r.case.count)&&r.case.viewport==='desktop'&&r.case.layers==='cvm'&&r.case.scenario==='normal';
function numeric(x){
 if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Invalid or missing benchmark measurement');
 return x;
}
function extract(raw){
 const records=lines(raw.toString()).filter(selected).map(r=>{
  if(!r.ok||r.errors.length||r.foreign.length)throw Error('Unsuccessful benchmark cell '+r.key);
  const arrived=r.loaded.filter(f=>f.at<=r.paintMark);
  if(arrived.reduce((n,f)=>n+f.gzip,0)!==r.loadedAtPaint||
    (r.engine==='lwc'&&(arrived.length!==1||arrived[0].path!=='/lwc.js')))throw Error('Unexpected loadedAtPaint accounting');
  return {engine:r.engine,rep:r.rep,case:r.case,paintMark:r.paintMark,coldPaintMs:r.cold.paintMs,
   heapDeltaBytes:r.heapDeltaBytes,loadedAtPaint:r.loadedAtPaint,panTotalMs:r.pan.total,zoomTotalMs:r.zoom.total};
 });
 records.sort((a,b)=>engines.indexOf(a.engine)-engines.indexOf(b.engine)||a.case.count-b.case.count||a.rep-b.rep);
 records[0].sourceSha256=sha(raw);
 return records;
}
function median3(values){
 return values.map(numeric).sort((a,b)=>a-b)[1];
}
function runP95(r){
 if(!r.panTotalMs.length||!r.zoomTotalMs.length)throw Error('Missing pan/zoom steps');
 const steps=[...r.panTotalMs,...r.zoomTotalMs].map(numeric).sort((a,b)=>a-b);
 // Nearest observation to .95*(n-1), ties to even as in Python round.
 const position=95*(steps.length-1),q=Math.floor(position/100),rem=position%100;
 return steps[q+Number(rem>50||(rem===50&&q%2===1))];
}
export function summarize(records){
 if(records.length!==27||records.some(r=>!selected(r))||!/^[0-9a-f]{64}$/.test(records[0].sourceSha256))throw Error('Expected 27 desktop CVM measurements and source digest');
 const cells=[];
 for(const engine of engines)for(const count of counts){
  const group=records.filter(r=>r.engine===engine&&r.case.count===count);
  if(group.map(r=>r.rep).sort().join()!=='1,2,3')throw Error('Missing or duplicate repetition: '+engine+' '+count);
  cells.push({engine,count,repetitions:group.length,coldPaintMs:median3(group.map(r=>r.coldPaintMs)),
   heapMB:median3(group.map(r=>numeric(r.heapDeltaBytes)/1e6)),firstMountGzipBytes:median3(group.map(r=>r.loadedAtPaint)),
   panZoomP95Ms:median3(group.map(runP95))});
 }
 return {source:'lumen-bench-lwc/results/raw-rc48.jsonl',sourceSha256:records[0].sourceSha256,
  dateUTC:new Date(Math.min(...records.map(r=>numeric(r.paintMark)))).toISOString().slice(0,10),
  machine:'Apple M4 Max, headless Chromium, software rendering',lwcVersion:'5.3.0',
  fixture:'Desktop 1440×900, 160 visible bars, candles + volume + two moving averages, normal scenario',
  method:'Median of three runs per cell. Each run pools its pan and zoom total step times before taking p95. Heap delta in decimal MB. loadedAtPaint sums gzip responses received by the cold mount cutoff.',cells};
}
const size=n=>n===1e6?'1M':n/1000+'k';
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function winners(cells){
 const groups=new Map();
 for(const n of counts){
  const v=cells.filter(c=>c.count===n).map(c=>c.panZoomP95Ms);
  const label=v[0]<Math.min(v[1],v[2])?'Lightweight Charts lower':Math.max(v[1],v[2])<v[0]?'Lumen lower':'mixed or tied';
  groups.set(label,[...(groups.get(label)||[]),size(n)]);
 }
 return [...groups].map(([label,ns])=>ns.join('/')+': '+label).join('; ');
}
export function render(s,dark){
 const bg=dark?'#101923':'#ffffff',fg=dark?'#edf4fb':'#15293b',muted=dark?'#b4c4d3':'#485d6e',rule=dark?'#4a5969':'#b9c6cf';
 const colors=dark?['#afbbca','#54d4ac','#e5a764']:['#526377','#00795c','#945000'];
 const out=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 792" role="img" aria-labelledby="title description">
<title id="title">Desktop OHLCV benchmark, Lumen rc.48 and Lightweight Charts 5.3.0</title>
<desc id="description">Four linear bar charts. Each group is ordered Lightweight Charts, Lumen default, Lumen extras off. Lower is better. Exact values are available in rc48-summary.json.</desc>
<rect width="960" height="792" fill="${bg}"/><g font-family="system-ui, sans-serif" fill="${fg}">`];
 const text=(x,y,value,sz=14,color=fg,weight=400,attrs='')=>out.push(`<text x="${x}" y="${y}" font-size="${sz}" font-weight="${weight}" fill="${color}" ${attrs}>${escape(value)}</text>`);
 text(32,43,'Desktop chart performance',30,fg,650);
 text(32,73,'Recorded rc.48 benchmark   /   Candles, volume and two moving averages   /   Lower is better',16,muted);
 labels.forEach((label,i)=>{const x=32+i*302;out.push(`<rect x="${x}" y="99" width="14" height="14" rx="2" fill="${colors[i]}"/>`);text(x+23,112,label);});
 function panel(x,y,title,subtitle,metric,ns,decimals){
  text(x,y,title,20,fg,650);text(x,y+24,subtitle,13,muted);
  const max=Math.max(...s.cells.filter(c=>ns.includes(c.count)).map(c=>c[metric]));
  ns.forEach((n,j)=>{
   const base=y+52+j*65;text(x,base+15,size(n),13,muted,550);
   engines.forEach((engine,i)=>{
    const c=s.cells.find(c=>c.engine===engine&&c.count===n),v=c[metric],width=v/max*274,row=base+i*16;
    out.push(`<rect x="${x+49}" y="${row-7}" width="${width.toFixed(3)}" height="9" fill="${colors[i]}"/>`);
    text(x+55+width,row+2,v.toFixed(decimals),12,fg,500,`data-engine="${engine}" data-count="${n}" data-metric="${metric}"`);
   });
  });
 }
 panel(32,163,'Cold first draw · ms','Cold mount to chart paint', 'coldPaintMs',counts,0);
 panel(511,163,'JavaScript heap delta · MB','1 million bars · decimal MB','heapMB',[1e6],0);
 panel(32,429,'Pan and zoom · p95 ms',winners(s.cells),'panZoomP95Ms',counts,2);
 panel(511,429,'First-mount JavaScript · gzip bytes','10k bars · responses received by mount cutoff','firstMountGzipBytes',[10000],0);
 out.push(`<path d="M32 662H928" stroke="${rule}"/>`);
 text(32,689,'Lumen: modules needed for the first chart mount. Lightweight Charts: the full library in one response.',15);
 text(32,716,s.machine+' · '+s.dateUTC+' UTC · median of 3 runs per cell',14,muted);
 text(32,742,'Archived results from '+s.source+'  ·  See the README for the separate Advanced Charts test.',14,muted);
 text(32,767,'Pan/zoom includes API and draw. CPU frequency and scheduling affect p95 across browser sessions.',14,muted);
 return out.join('\n')+'\n</g></svg>\n';
}
async function main(args){
 if(args.length&&!(args.length===2&&args[0]==='--raw'))throw Error('Usage: node scripts/gen-perf-chart.mjs [--raw <path-to>/raw-rc48.jsonl]');
 const records=args.length?extract(await readFile(args[1])):lines(await readFile(new URL(subset,dir),'utf8'));
 const s=summarize(records);await mkdir(dir,{recursive:true});
 if(args.length)await writeFile(new URL(subset,dir),records.map(r=>JSON.stringify(r)).join('\n')+'\n');
 await writeFile(new URL('rc48-summary.json',dir),JSON.stringify(s,null,2)+'\n');
 for(const mode of ['light','dark'])await writeFile(new URL('perf-comparison.'+mode+'.svg',dir),render(s,mode==='dark'));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main(process.argv.slice(2));
