import {Chart} from './lumen.mjs';
export function createLumenElementClass(Base,ChartClass=Chart){
 return class LumenChartElement extends Base {
  static observedAttributes=['symbol','interval','theme','height','datafeed'];
  constructor(){super();this._chart=null;this._feed=undefined;this._ready=Promise.resolve();this._listeners=[];if(Object.hasOwn(this,'datafeed')){const value=this.datafeed;delete this.datafeed;this._feed=value;}}
  connectedCallback(){
   if(this._chart)return;
   const root=this.shadowRoot||this.attachShadow({mode:'open'}),doc=this.ownerDocument;
   const style=doc.createElement('style');style.textContent=':host{display:block;min-width:0} .mount{width:100%;min-width:0;overflow:hidden}';
   this._mount=doc.createElement('div');this._mount.className='mount';root.replaceChildren(style,this._mount);
   try{
    this._size();
    this._chart=new ChartClass(this._mount,{label:this.getAttribute('symbol')||'OHLCV',height:'100%',interval:this.getAttribute('interval')||undefined,theme:this.getAttribute('theme')||'dark',datafeed:this.datafeed,history:this.history,drawingScope:this.id||this.getAttribute('symbol')||'lumen-element',initialPanes:[],agentBridge:this.agentBridge,symbols:this.symbols,onSymbolChange:this.onSymbolChange});
    for(const type of ['crosshair','bar','trade','range','gap','ready','error','intervalrequest','backtest','sweep','replay']){
     const listener=event=>this.dispatchEvent(new CustomEvent(type,{detail:event.detail,bubbles:true,composed:true}));this._chart.addEventListener(type,listener);this._listeners.push(()=>this._chart?.removeEventListener(type,listener));
    }
    this._watch(this._chart.ready);
   }catch(error){this._chart?.destroy();this._chart=null;this._watch(Promise.reject(error));this.dispatchEvent(new CustomEvent('error',{detail:{source:'element',message:error.message},bubbles:true,composed:true}));}
  }
  _size(){if(!this._mount)return;const value=this.getAttribute('height')||'480';if(!/^(\d+(?:\.\d+)?)(px|%|vh|dvh)?$/.test(value)||parseFloat(value)<=0)throw TypeError('lumen-chart height requires a positive CSS height');this._mount.style.height=/^\d+(?:\.\d+)?$/.test(value)?value+'px':value;}
  _watch(promise){this._ready=Promise.resolve(promise);this._ready.catch(()=>{});return this._ready;}
  _require(){if(!this._chart)throw Error('Connect <lumen-chart> before calling its methods');return this._chart;}
  attributeChangedCallback(name,old,value){
   if(old===value||!this._chart)return;
   try{
   if(name==='height'){this._size();return;}
   if(name==='theme'){this._chart.setTheme(value||'dark');return;}
   if(name==='interval'){this._watch(this._chart.setInterval(value||'1m'));return;}
   if(name==='datafeed'){this._feed=undefined;this._watch(this._chart.setDatafeed(value));return;}
   if(name==='symbol'){this.disconnectedCallback();this.connectedCallback();}
   }catch(error){this._watch(Promise.reject(error));this.dispatchEvent(new CustomEvent('error',{detail:{source:'element',message:error.message},bubbles:true,composed:true}));}
  }
  disconnectedCallback(){this._listeners.splice(0).forEach(fn=>fn());this._chart?.destroy();this._chart=null;}
  get chart(){return this._chart;}
  get ready(){return this._ready;}
  get datafeed(){return this._feed??this.getAttribute('datafeed')??undefined;}
  set datafeed(value){this._feed=value;if(this._chart)this._watch(this._chart.setDatafeed(value));}
  get scripts(){return this._require().scripts;}
  get indicators(){return this._require().indicators;}
  get walletFlow(){return this._require().walletFlow;}
  get effects(){return this._require().effects;}
  get replay(){return this._require().replay;}
  searchSymbols(query){return this._require().searchSymbols(query);}
  get backtest(){return this._require().backtest;}
  get plugins(){return this._require().plugins;}
  get alerts(){return this._require().alerts;}
  get drawings(){return this._require().drawings;}
  exec(command){return this._chart?this._chart.exec(command):Promise.resolve({ok:false,error:{code:'NOT_CONNECTED',message:'Connect lumen-chart first',path:''}});}
  setData(...args){this._require().setData(...args);}
  update(bar){this._require().update(bar);}
  setTrades(rows){this._require().setTrades(rows);}
  setMetrics(value){this._require().setMetrics(value);}
  setInterval(value){this.setAttribute('interval',value);return this.ready;}
  applyOptions(options){return this._require().applyOptions(options);}
  setTheme(value){this.setAttribute('theme',value);}
  screenshot(type,quality){return this._require().screenshot(type,quality);}
  destroy(){this.disconnectedCallback();}
 };
}
export function defineLumenElement(registry=globalThis.customElements,Base=globalThis.HTMLElement){
 if(!registry)return null;const existing=registry.get('lumen-chart');if(existing)return existing;
 if(!Base)throw Error('HTMLElement is unavailable');const Element=createLumenElementClass(Base);registry.define('lumen-chart',Element);return Element;
}
export const LumenElement=defineLumenElement();
