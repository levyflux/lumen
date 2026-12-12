// Runs inside each engine's own browser page. No host data or market requests.
export async function install({engine,libraryPath,width,height}){
  const root=document.createElement('div');
  if(engine==='advanced')window.tvWidget.remove();
  root.style.cssText='width:'+width+'px;height:'+height+'px';
  document.body.replaceChildren(root);
  const minute=60000,last=Date.UTC(2026,10,30,23,59);
  const time=(count,i)=>last-(count-i-1)*minute;
  function generate(count){
    let seed=982451653;
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
    return Array.from({length:count},(_,i)=>{
      const open=15000+Math.round(550*Math.sin(i*.11)+80*random());
      const close=open+Math.floor(200*random())-100;
      return {time:time(count,i),open:open/100,high:(Math.max(open,close)+29)/100,
        low:(Math.min(open,close)-27)/100,close:close/100,volume:1+Math.floor(500*random())};
    });
  }
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const seedRows=generate(512);
  let rows=seedRows,replace,range,read,version,turn=0,requests=[];
  if(engine==='lumen'){
    const {mountChart}=await import('/direct.mjs');
    const chart=mountChart(root,{height,intervalMs:minute,initialPanes:[],label:'BASE'});
    const plot=()=>chart.element.shadowRoot.getElementById('plot').lumenView;
    chart.setData(seedRows,'BASE');
    await chart.ready;
    replace=()=>chart.setData(rows,'RUN'+(++turn));
    range=(end,bars)=>chart.setVisibleRange({bars,end});
    read=()=>[plot().firstTime,plot().lastTime];
  }else if(engine==='lwc'){
    const lib=window.LightweightCharts;
    version=lib.version();
    const chart=lib.createChart(root,{width,height,timeScale:{timeVisible:true}});
    const price=chart.addSeries(lib.CandlestickSeries);
    const volume=chart.addSeries(lib.HistogramSeries,{priceScaleId:'',priceFormat:{type:'volume'}});
    volume.priceScale().applyOptions({scaleMargins:{top:.85,bottom:.03}});
    replace=()=>{
      price.setData(rows.map(({time,open,high,low,close})=>({time:time/1000,open,high,low,close})));
      volume.setData(rows.map(row=>({time:row.time/1000,value:row.volume,color:row.close>=row.open?'#089981':'#f23645'})));
    };
    replace();
    const scale=chart.timeScale();
    range=(end,bars)=>scale.setVisibleLogicalRange({from:end-bars,to:end-1});
    read=()=>{const r=scale.getVisibleRange();return [r.from*1000,r.to*1000];};
  }else{
    const tv=window.TradingView;
    version=tv.version().split(' (')[0];
    const later=(callback,...args)=>setTimeout(()=>callback(...args),0);
    const feed={
      onReady:cb=>later(cb,{supported_resolutions:['1']}),
      searchSymbols:(text,exchange,type,cb)=>later(cb,[]),
      resolveSymbol:(name,cb)=>later(cb,{name,ticker:name,description:name,type:'crypto',session:'24x7',
        timezone:'Etc/UTC',exchange:'BENCH',listed_exchange:'BENCH',minmov:1,pricescale:100,format:'price',
        has_intraday:true,intraday_multipliers:['1'],supported_resolutions:['1'],volume_precision:0}),
      subscribeBars(){},unsubscribeBars(){},
      getBars(symbol,resolution,params,cb){
        // Deliberately stress a bulk response. A production adapter usually pages.
        const data=params.firstDataRequest?rows:[];
        requests.push({requested:params.countBack,delivered:data.length,to:params.to});
        later(cb,data,{noData:!data.length});
      }
    };
    const widget=new tv.widget({container:root,width,height,library_path:libraryPath,locale:'en',
      symbol:'BASE',interval:'1',datafeed:feed,disabled_features:['use_localstorage_for_settings','create_volume_indicator_by_default']});
    await widget.chartReady();
    const chart=widget.activeChart();
    if(!chart.dataReady())await new Promise(resolve=>chart.dataReady(resolve));
    await chart.createStudy('Volume',false,false);
    const studies=chart.getAllStudies();
    if(studies.length!==1||!/volume/i.test(studies[0].name))throw Error(JSON.stringify(studies));
    replace=()=>new Promise(resolve=>widget.setSymbol('RUN'+(++turn),'1',()=>{
      if(chart.dataReady())resolve();else chart.dataReady(resolve);
    }));
    range=(end,n)=>chart.setVisibleRange({from:time(rows.length,end-n)/1000,to:time(rows.length,end-1)/1000});
    read=()=>{const r=chart.getVisibleBarsRange();return [r.from*1000,r.to*1000];};
  }
  // Check the price pane after the timed steps, outside the load clock.
  function verifyCandles(){
    const surface=engine==='lumen'?root.firstElementChild.shadowRoot:
      engine==='advanced'?root.querySelector('iframe').contentDocument:root;
    for(const canvas of surface.querySelectorAll('canvas')){
      if(canvas.width<width/2||canvas.height<height/3)continue;
      const ctx=canvas.getContext('2d');
      if(!ctx)continue;
      const pixels=ctx.getImageData(0,Math.floor(canvas.height*.1),Math.floor(canvas.width*.9),Math.floor(canvas.height*.6)).data;
      let green=0,red=0;
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+1]-pixels[i]>60)green++;
        if(pixels[i]-pixels[i+1]>60)red++;
      }
      if(green>200&&red>200)return;
    }
    throw Error(engine+' missing two candle directions');
  }
  const timings=[];
  async function draw(end,n,load=false){
    await frame();
    const start=performance.now();
    if(load)await replace();
    await range(end,n);
    await frame();await frame();
    const elapsed=performance.now()-start;
    const actual=read(),expected=[time(rows.length,end-n),time(rows.length,end-1)];
    if(actual.some((v,i)=>!Number.isFinite(v)||v!==expected[i]))
      throw Error(JSON.stringify({engine,n,end,actual,expected,requests}));
    return elapsed;
  }
  await draw(400,160);
  window.sample={
    prepare(count){rows=generate(count);requests=[];},
    async run(){
      const end=rows.length-240;
      const load=await draw(end,160,true);
      timings.length=0;
      for(let i=0;i<12;i++)timings.push(await draw(end-(i%2?0:40),160));
      for(let i=0;i<12;i++)timings.push(await draw(end,i%2?160:120));
      // Require both extremes without a second delivery or a synthetic gap.
      const oldest=await draw(160,160);verifyCandles();
      const latest=await draw(rows.length,160);verifyCandles();
      if(engine==='advanced'&&(requests.filter(q=>q.delivered>0).length!==1||requests[0].delivered!==rows.length))
        throw Error('Unexpected paging '+JSON.stringify(requests));
      return {load,oldest,latest,steps:timings,requests,first:rows[0].time,last:rows.at(-1).time};
    },
    async reset(){rows=seedRows;await draw(400,160,true);}
  };
  return version;
}
