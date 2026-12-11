// Injecting the renderer keeps this public facade independent of DOM construction
// and makes lifecycle/event forwarding testable without launching a browser.
export function createChartClass(mount){
 return class Chart extends EventTarget {
  constructor(container,options={}){
   super();this._chart=mount(container,options);this._releases=[];this._destroyed=false;
   for(const type of ['crosshair','bar','trade','range','gap','ready','error','intervalrequest','paper','backtest','sweep','replay']){
    const listener=event=>this.dispatchEvent(new CustomEvent(type,{detail:event.detail}));
    this._chart.addEventListener(type,listener);this._releases.push(()=>this._chart.removeEventListener(type,listener));
   }
  }
  get element(){return this._chart.element;}
  get ready(){return this._chart.ready.then(()=>this);}
  get info(){return this._chart.info;}
  get interval(){return this._chart.interval;}
  get gaps(){return this._chart.gaps;}
  get scripts(){return this._chart.scripts;}
  get indicators(){return this._chart.indicators;}
  get walletFlow(){return this._chart.walletFlow;}
  get effects(){return this._chart.effects;}
  get replay(){return this._chart.replay;}
  searchSymbols(query){return this._chart.searchSymbols(query);}
  get backtest(){return this._chart.backtest;}
  inspectTime(time){return this._chart.inspectTime(time);}
  get plugins(){return this._chart.plugins;}
  get paper(){return this._chart.paper;}
  configureCrypto(options){return this._chart.configureCrypto(options);}
  get watchlist(){return this._chart.watchlist;}
  get layout(){return this._chart.layout;}
  bindLayout(controller){this._chart.layout=controller;}
  get alerts(){return this._chart.alerts;}
  get drawings(){return this._chart.drawings;}
  exec(command){return this._chart.exec(command);}
  setData(...args){this._chart.setData(...args);}
  update(bar){this._chart.update(bar);}
  setTrades(rows){this._chart.setTrades(rows);}
  setMetrics(value){this._chart.setMetrics(value);}
  setInterval(value){return this._chart.setInterval(value).then(()=>this);}
  setVisibleRange(key){this._chart.setVisibleRange(key);}
  applyOptions(options){return this._chart.applyOptions(options).then(()=>this);}
  setTheme(value){this._chart.setTheme(value);}
  setDatafeed(feed,options){return this._chart.setDatafeed(feed,options).then(()=>this);}
  screenshot(type,quality){return this._chart.screenshot(type,quality);}
  setAlertBaseline(price){this._chart.setAlertBaseline(price);}
  pushAlertTick(tick){return this._chart.pushAlertTick(tick);}
  destroy(){if(this._destroyed)return;this._destroyed=true;this._releases.splice(0).forEach(fn=>fn());this._chart.destroy();}
 };
}
