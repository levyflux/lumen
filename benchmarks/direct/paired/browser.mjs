const engine = new URL(location.href).searchParams.get('engine');
const count = Number(new URL(location.href).searchParams.get('count'));
const settings = { width:1000, height:480, visible:116, count };
const root = document.getElementById('surface');
root.style.width = settings.width+'px';
root.style.height = settings.height+'px';
const epoch = 1_760_000_040_000;
let randomState = 0x4d724971;
const random = () => ((randomState = (Math.imul(randomState,1664525)+1013904223)>>>0)/2**32);
const round = value => Math.round(value*100)/100;
let lastClose = 100;
const rows = Array.from({length:count}, (_,i) => {
  const open=lastClose;
  const close=lastClose=round(open+(random()-.49)*1.3);
  return { time:epoch+i*60_000, open, high:round(Math.max(open,close)+.05+random()), low:round(Math.min(open,close)-.05-random()), close, volume:1+Math.floor(random()*499) };
});
const initial = rows.at(-1);
const expectedRange = { from:rows.length-settings.visible, to:rows.length-1 };
let adapter;
let last = initial;
const frame = () => new Promise(requestAnimationFrame);
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

function parseColor(value) {
  if (/^#[a-f\d]{6}$/i.test(value)) return [1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
  const probe = document.createElement('canvas').getContext('2d');
  probe.fillStyle=value;
  const normalized=probe.fillStyle;
  return /^#[a-f\d]{6}$/i.test(normalized) ? parseColor(normalized) : [];
}
function verifyPixels() {
  const colors = adapter.candlestickColors().map(parseColor);
  if (colors.length!==2 || colors.some(c=>c.length!==3)) return [0,0];
  const counts = [0,0];
  for (const canvas of adapter.layers()) {
    const width = Math.floor(canvas.width*.96), height = Math.floor(canvas.height*.79);
    const data = canvas.getContext('2d').getImageData(0,0,width,height).data;
    for (let i=0;i<data.length;i+=4) {
      for (let k=0;k<2;k++) {
        if (data[i]===colors[k][0] && data[i+1]===colors[k][1] && data[i+2]===colors[k][2] && data[i+3]===255) counts[k]++;
      }
    }
  }
  return counts;
}
function rangeMatches() {
  const range=adapter.range();
  return range?.from===expectedRange.from && range.to===expectedRange.to;
}
async function qualifyingFrame(predicate, timeout=30_000) {
  const deadline=performance.now()+timeout;
  while (performance.now()<deadline) {
    await frame();
    if (predicate()) { const timestamp=await frame(); return timestamp; }
  }
  throw Error('Expected paint did not qualify: '+JSON.stringify(adapter.range())+' expectedRange='+JSON.stringify(expectedRange)+' last='+adapter.last());
}
const quantized = () => { const rect=adapter.surface().getBoundingClientRect(); return [rect.width,rect.height]; };
async function mount() {
  const t0=performance.now();
  if (engine==='lwc') {
    await new Promise((resolve,reject) => {
      const script=document.createElement('script');
      script.src='/lwc/standalone.js';
      script.onload=resolve;
      script.onerror=reject;
      document.head.append(script);
    });
  }
  const module=await import(engine==='prior'?'/prior-adapter.mjs':engine==='lumen'?'/lumen-adapter.mjs':engine==='direct'?'/direct-adapter.mjs':'/lwc-adapter.mjs');
  adapter=module.mount(root,rows,settings);
  const t1=await qualifyingFrame(()=>adapter.surface()&&rangeMatches()&&adapter.last()===adapter.expected(initial));
  const colors=verifyPixels();
  if (colors.some(n=>n<50)) throw Error('Candlestick pixels missing: '+colors.join(','));
  const size=quantized();
  if (size[0]!==settings.width||size[1]!==settings.height) throw Error('Mismatched chart surface '+size.join('×'));
  if (!adapter.timeCheck(initial)) throw Error('Last candle time did not qualify');
  return { ms:t1-t0, range:adapter.range(), plotWidth:adapter.plotWidth(), size, pixelCounts:colors, initial };
}
function startFrames(trackQuote=false) {
  const timestamps=[],quotes=new Set();
  let raf;
  const listen=now=>{timestamps.push(now);if(trackQuote)quotes.add(adapter.last());raf=requestAnimationFrame(listen);};
  raf=requestAnimationFrame(listen);
  return () => {
    cancelAnimationFrame(raf);
    return {frames:timestamps.slice(1).map((t,i)=>t-timestamps[i]),observedQuoteValues:quotes.size};
  };
}
let stopFrames;
let worker;
async function prepareFeed(){
  worker=new Worker('/feed-worker.mjs',{type:'module'});
  await prepare();
}
async function updateFeed() {
  const intervalMs=1000/30, durationMs=1200, planned=36;
  const offsets=[];
  const updates=Array.from({length:planned},(_,i)=>{
    const sequence=i+1, price=round(initial.close+sequence*.07);
    const time=initial.time+Math.floor(sequence/3)*60_000;
    return {time,open:initial.open,high:round(Math.max(initial.open,price)+.26),
      low:round(Math.min(initial.open,price)-.34),close:price,volume:initial.volume+sequence};
  });
  const stop=startFrames(true);
  const start=performance.timeOrigin+performance.now();
  const {begin,lastEmittedAt}=await new Promise((resolve,reject)=>{
    const deadline=setTimeout(()=>reject(Error('Timed out receiving fixed feed')),20000);
    worker.onerror=error=>{clearTimeout(deadline);reject(error);};
    worker.onmessage=({data:{row,begin,emittedAt}})=>{
      offsets.push({sourceMs:emittedAt-begin,mainReceivedMs:performance.timeOrigin+performance.now()-begin});
      last=row;
      adapter.update(row);
      if(offsets.length===planned){clearTimeout(deadline);resolve({begin,lastEmittedAt:emittedAt});}
    };
    worker.postMessage({updates,intervalMs});
  });
  const end=performance.timeOrigin+await qualifyingFrame(()=>adapter.last()===adapter.expected(last)&&adapter.timeCheck(last));
  worker.terminate();
  return { feedMs:end-start, sourceMs:lastEmittedAt-begin, settleMs:end-lastEmittedAt, offsets,
    ...stop(), delivered:offsets.length, receivedWithinWindow:offsets.filter(v=>v.mainReceivedMs<=durationMs).length,
    appended:Math.floor(planned/3), planned, last, range:adapter.range() };
}
async function prepare() { await Promise.all([sleep(100), frame()]); }
window.bench={ mount, prepare, prepareFeed, updateFeed, settings, range:()=>adapter.range(), pixels:verifyPixels,
  stopInteraction:()=>({...stopFrames(),range:adapter.range()}),
  startInteraction:()=>{stopFrames=startFrames();}, plotWidth:()=>adapter.plotWidth() };
