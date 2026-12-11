const params=new URL(location.href).searchParams;
const build=params.get('build'), mode=params.get('mode');
const {mountChart}=await import('/'+build+'/direct.mjs');

const count=100_000, step=60_000, epoch=1_760_000_040_000, label='BTC / USD';
const fmt=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const round=value=>Math.round(value*100)/100;
const timeText=(t,precise)=>new Date(t).toISOString().slice(5,precise?19:16).replace('T',' ');
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function ensure(ok,message){if(!ok)throw new Error(message);}

function history(){
  let state=0x4d724971, lastClose=100;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  return Array.from({length:count},(_,i)=>{
    const open=lastClose;
    const close=lastClose=round(open+(random()-.49)*1.3);
    return {time:epoch+i*step,open,close,high:round(Math.max(open,close)+.05+random()),
      low:round(Math.min(open,close)-.05-random()),volume:1+Math.floor(random()*499)};
  });
}
function feed(last){
  return Array.from({length:36},(_,i)=>{
    const sequence=i+1, close=round(last.close+sequence*.07);
    return {time:last.time+Math.floor(sequence/3)*step,open:last.open,close,
      high:round(Math.max(last.open,close)+.26),low:round(Math.min(last.open,close)-.34),
      volume:last.volume+sequence};
  });
}

async function hashCanvas(canvas){
  const {width,height}=canvas;
  const rgba=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',rgba));
  return {width,height,sha256:Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')};
}

const surface=document.getElementById('surface');
async function run(){
  const snapshots=[], rows=history(), updates=feed(rows.at(-1));
  const chart=mountChart(surface,{label,intervalMs:step,height:surface.clientHeight});
  const root=chart.element.shadowRoot, plot=root.getElementById('plot');
  const get=id=>root.getElementById(id);
  const text=id=>get(id).textContent;
  const workspace=root.querySelector('.lumen-workspace');
  const dateNode=()=>get('info').querySelector('time');
  const markerNodes=()=>[...root.querySelectorAll('.trade-marker')];
  const legendNodes=()=>[...root.querySelectorAll('#subnote [data-series]')];
  const paneNames=['EMA_PANE','RSI','MACD','STOCH','ATR','OBV'];

  async function settled(expected=null,visibleTail=false){
    const deadline=performance.now()+5000;
    while(performance.now()<deadline){
      await frame();
      const ready=plot.width>0&&plot.height>0&&dateNode()&&(!expected||text('quote')===fmt.format(expected.close));
      const matchingTime=!visibleTail||
        (dateNode()?.textContent===timeText(expected.time,true)+' UTC'&&
           text('range-date').endsWith(timeText(expected.time,false)+' UTC'));
      if(ready&&matchingTime){await frame();return;}
    }
    throw new Error('Chart never settled: '+JSON.stringify({expected,quote:text('quote'),range:text('range-date')}));
  }
  async function snapshot(name,{
    expected=rows.at(-1),visibleTail=true,
  }={}){
    await settled(expected,visibleTail);
    const legend=legendNodes().map(node=>({
      series:node.dataset.series, inPane:node.hasAttribute('data-pane'),
      pressed:node.getAttribute('aria-pressed'),description:node.getAttribute('aria-description'),
      readout:node.querySelector('.series-readout')?.textContent??null,
    }));
    const visiblePanes=legend.filter(row=>row.inPane).map(row=>row.series);
    const expectedPanes=mode==='six'?paneNames:[];
    ensure(JSON.stringify(visiblePanes)===JSON.stringify(expectedPanes),'Unexpected study pane set: '+visiblePanes);
    ensure(legend.find(row=>row.series==='VOL')?.pressed==='true','Volume legend is visible');
    ensure(legend.filter(row=>row.inPane).every(row=>row.pressed==='true'&&/\d/.test(row.readout??'')),
      'A default study failed to render any value');
    const state={
      name, quote:text('quote'), range:text('range-date'), selectedTime:dateNode().textContent,
      candleInfo:text('info'), stats:text('stats'), latestHidden:get('latest').hidden,
      paneHeight:get('plot-stack').dataset.pricePaneHeight,
      theme:workspace.dataset.theme, scheme:workspace.dataset.scheme,
      studyValues:text('study-values'), legend,
      markers:markerNodes().map(node=>({
        label:node.getAttribute('aria-label'),pressed:node.getAttribute('aria-pressed'),
        left:node.style.left,top:node.style.top,
      })),
      walletDetail:root.querySelector('.trade-detail:not([hidden])')?.textContent??null,
      chart:await hashCanvas(plot),
    };
    const anchors=root.querySelector('.trade-anchors:not([hidden])');
    if(anchors?.width&&anchors?.height)state.anchors=await hashCanvas(anchors);
    snapshots.push(state);
    if(window.captureComposed&&['history-initial','feed-36-append','paper-light-with-wallets','dense-candles'].includes(name)){
      await window.captureComposed(name);
    }
    return state;
  }

  const keyboard=(key,shiftKey=false)=>plot.dispatchEvent(new KeyboardEvent('keydown',{
    key,shiftKey,bubbles:true,cancelable:true,
  }));
  try{
    if(mode==='price')get('study-clear').click();
    chart.setData(rows);
    await document.fonts.ready;
    const initial=await snapshot('history-initial');
    for(const [index,candle] of updates.entries()){
      const append=candle.time>rows.at(-1).time;
      if(append)rows.push(candle);else rows[rows.length-1]=candle;
      chart.update(candle);
      const state=await snapshot('feed-'+String(index+1).padStart(2,'0')+(append?'-append':'-replace'));
      ensure(state.stats.includes(rows.length.toLocaleString('en-US')),'Candle count mismatch after '+state.name);
      ensure(state.chart.sha256!==snapshots.at(-2).chart.sha256,'New close/volume did not repaint: '+state.name);
    }
    if(mode==='price')return snapshots;

    const buyBar=rows.at(-6), sellBar=rows.at(-14);
    chart.setTrades([
      {time:buyBar.time+75,wallet:'North short list',walletId:'north',side:'buy',price:buyBar.close,amount:1.25},
      {time:sellBar.time+125,wallet:'Harbor short list',walletId:'harbor',side:'sell',price:sellBar.close,amount:2.5},
    ]);
    const marked=await snapshot('followed-wallets');
    ensure(marked.markers.length===2,'Expected two distinct followed-wallet markers');
    markerNodes()[0].click();
    const detail=await snapshot('followed-wallet-detail');
    ensure(detail.walletDetail?.includes('short list'),'Marker did not show its wallet detail');

    root.querySelector('#style-preference input[value="b"]').click();
    const light=await snapshot('paper-light-with-wallets');
    ensure(light.theme==='b'&&light.scheme==='light','Expected light theme B');
    ensure(light.chart.sha256!==marked.chart.sha256,'Theme did not repaint the chart');
    ensure(light.markers.length===2,'Theme change removed wallet markers');

    keyboard('+');
    const zoomed=await snapshot('keyboard-zoom');
    ensure(zoomed.range!==light.range,'Zoom failed to change visible range');
    keyboard('ArrowLeft',true);
    keyboard('ArrowLeft');
    const panned=await snapshot('keyboard-pan-inspect',{visibleTail:false});
    ensure(!panned.latestHidden&&panned.selectedTime!==zoomed.selectedTime,'Pan/inspection did not leave the latest candle');

    const first=rows[0];
    rows.unshift({...first,time:first.time-step});
    chart.setData(rows,label,{preserveView:true});
    const older=await snapshot('older-history-preserve-view',{visibleTail:false});
    ensure(older.range===panned.range&&older.selectedTime===panned.selectedTime,'Older history reset its chosen window');

    const latest=rows.at(-1);
    const next={...latest,time:latest.time+step,close:round(latest.close+.19),high:round(latest.high+.19)};
    rows.push(next);
    chart.update(next);
    const offscreen=await snapshot('append-while-panned',{visibleTail:false});
    ensure(offscreen.range===older.range&&offscreen.selectedTime===older.selectedTime,'Live append moved a panned chart');
    get('latest').click();
    const returned=await snapshot('return-to-live');

    // Keep endpoints fixed while correcting some interior timestamps.
    const corrected=rows.map((row,i)=>i>rows.length-80&&i<rows.length-1&&i%3
      ?{...row,time:row.time+15_000}:row);
    chart.setData(corrected,label,{preserveView:true});
    const changed=await snapshot('history-clock-correction');
    ensure(changed.quote===offscreen.quote,'Timestamp-only history correction changed the quote');
    ensure(changed.range===returned.range,'Interior timestamp correction moved the range endpoints');
    ensure(changed.chart.sha256!==returned.chart.sha256,'Timestamp correction did not move any time-axis pixels');
    ensure(initial.chart.width>0,'Initial chart uses a real backing store');

    for(let i=0;i<13;i++)keyboard('-');
    const dense=await snapshot('dense-candles');
    const span=rows.length-Number(get('scrub').value);
    const spacing=(plot.clientWidth-72)/span;
    ensure(dense.latestHidden&&spacing>0&&spacing<1,'Dense test must paint subpixel candle spacing');
    dense.candleSpacing=spacing;
    return snapshots;
  }finally{chart.destroy();}
}

window.runPixelFixture=run;
