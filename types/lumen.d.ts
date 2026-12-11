/** Lumen public API. All timestamps are UTC Unix milliseconds. */
export interface Candle { time:number; open:number; high:number; low:number; close:number; volume:number }
export interface TradeSource { url:string; label:string }
export interface Trade { time:number; side:'buy'|'sell'; wallet:string; walletId?:string; avatar?:string;avatarUrl?:string;image?:string; price:number; amount?:number; source?:TradeSource }
export type VolumeBasis='base'|'quote';
export type MetricKey='OI'|'FUNDING'|'TAKER_BUY'|'TAKER_SELL'|'LIQ_LONG'|'LIQ_SHORT'|'LIQUIDITY'|'LONG_SHORT';
export type Metrics=Partial<Record<MetricKey,{unit:string;points:readonly {time:number;value:number}[]}>>;
export interface DataOptions { preserveView?:boolean;volumeBasis?:VolumeBasis;intervalMs?:number }
export interface ChartData {
 setData(rows:readonly Candle[],title?:string,options?:DataOptions):void;
 /** Replace the last candle or append a newer candle. Older corrections use setData. */
 update(row:Candle):void;
 setTrades(rows:readonly Trade[]):void;
 setMetrics(metrics:Metrics):void;
 destroy():void;
}
export interface CreateChartOptions { url?:string;label?:string;height?:number;volumeBasis?:VolumeBasis;intervalMs?:number;drawingScope?:string }
/** Same-origin iframe chart. Alerts and direct-renderer controls belong to mountChart. */
export function createChart(container:HTMLElement,options?:CreateChartOptions):ChartData;
export function validateCandleValues(time:number,open:number,high:number,low:number,close:number,volume:number):void;
export function checkedCandle(bar:Candle):Candle;
export function checkedTrades(trades:readonly Trade[]):Trade[];
export function tradeSource(value:unknown):TradeSource|null;
export type IndicatorValue=number|string|boolean;
export type IndicatorParams=Record<string,IndicatorValue>;
export interface NumericSeries { readonly length:number; [index:number]:number }
export interface IndicatorInput { key:string;label:string;type:'number'|'source'|'color'|'boolean'|'string';default:IndicatorValue;min?:number;max?:number;step?:number }
export interface IndicatorOutput { key:string;label:string;style:'line'|'histogram'|'area'|'band';color:string }
export type IndicatorOutputs=Record<string,NumericSeries>;
export interface IndicatorContext {
 readonly length:number;
 /** Chart timeframe metadata when supplied by the host; no synthesized bars. */
 readonly intervalMs?:number;
 /** Last index on compute; the changed index on update. Accessors read real bars only. */
 readonly index:number;
 readonly params:Readonly<IndicatorParams>;
 readonly volumeBasis:VolumeBasis;
 open(index:number):number;high(index:number):number;low(index:number):number;close(index:number):number;volume(index:number):number;time(index:number):number;
 /** Per-instance scratch state, cleared on full recompute or parameter edits. */
 state:Record<string,any>;
 outputs:IndicatorOutputs;
}
export interface IndicatorDefinition {
 id:string;name:string;shortName?:string;aliases?:readonly string[];category?:string;description?:string;pane:'overlay'|'separate';inputs:readonly IndicatorInput[];outputs:readonly IndicatorOutput[];
 precision?:number;range?:{min:number;max:number}|'auto';levels?:readonly {value:number;label:string}[];
 compute(ctx:IndicatorContext):IndicatorOutputs;
 /** Return full arrays, return a scalar per output at i, or mutate ctx.outputs. */
 update?(ctx:IndicatorContext,i:number):Record<string,NumericSeries|number>|void;
}
export function registerIndicator(def:IndicatorDefinition):string;
export function unregisterIndicator(id:string):boolean;
export function listIndicators():readonly Readonly<IndicatorDefinition>[];
export function loadBuiltinIndicators():Promise<readonly Readonly<IndicatorDefinition>[]>;
export interface IndicatorInstance { key:string;id:string;params:IndicatorParams }
export interface ChartIndicators {
 ready():Promise<ReturnType<ChartIndicators['list']>>;
 add(id:string,params?:IndicatorParams,options?:{persist?:boolean}):string;
 remove(key:string):boolean;
 list():IndicatorInstance[];
 update(key:string,params:IndicatorParams):void;
}
export interface ProtectedRect { left:number;right:number;top:number;bottom:number;kind?:string }
export interface PriceAlert {options?:AlertOptions; id:string;price:number;condition:'up'|'down'|'touch';status:'armed'|'triggered';createdAt:number;armedAt:number;triggeredAt:number|null;triggeredPrice:number|null }
export interface AlertTick { source:string;time:number;price:number;receivedAt?:number }
export interface ChartAppearance {
 symbol?:{style?:'candles'|'hollow'|'bars'|'line'|'area'|'heikin-ashi';upBody?:string|null;downBody?:string|null;upBorder?:string|null;downBorder?:string|null;upWick?:string|null;downWick?:string|null;body?:boolean;border?:boolean;wick?:boolean};
 status?:{symbol?:boolean;ohlc?:boolean;change?:boolean;indicators?:boolean;volume?:boolean};
 scales?:{mode?:'auto'|'log'|'percent'|'indexed';invert?:boolean;lastPrice?:'value'|'value-countdown'|'off';indicatorChips?:boolean;timeFormat?:'12h'|'24h';timezone?:'UTC'|'local'};
 canvas?:{background?:'solid'|'gradient';color?:string|null;gradientColor?:string|null;horizontalGrid?:boolean;verticalGrid?:boolean;gridColor?:string|null;crosshairStyle?:'solid'|'dashed'|'dotted';crosshairColor?:string|null;watermark?:boolean;fontSize?:10|11|12|13|14};
 wallet?:{avatarSize?:'S'|'M'|'L';amounts?:boolean;whaleUsd?:number|null};
}
export interface SymbolInfo {symbol:string;name:string;exchange:string;type:string;icon?:string;datafeed?:string|Datafeed}
export interface ReplayState {action?:string;active:boolean;playing:boolean;speed:number;index:number;time:number|null;visible:number;total:number}
export interface ReplayAPI {start(time:number):Promise<ReplayState>;step():Promise<ReplayState>;play(speed?:number):Promise<ReplayState>;pause():Promise<ReplayState>;stop():Promise<ReplayState>}
export interface MountChartOptions { crypto?:CryptoOptions; symbols?:SymbolInfo[]|(()=>SymbolInfo[]);onSymbolChange?:(symbol:SymbolInfo,chart:DirectChart)=>void|Promise<void>; appearance?:ChartAppearance; effects?:boolean;animations?:boolean; agentBridge?:AgentBridgeOptions;onTimeframe?:(interval:string)=>void|Promise<void>; walletFlow?:WalletFlowOptions; datafeed?:string|Datafeed;interval?:string;history?:HistoryOptions;theme?:'dark'|'light'|'default'; label?:string;height?:number|string;volumeBasis?:VolumeBasis;intervalMs?:number;drawingScope?:string|null;initialPanes?:string[];onCrosshairTime?:(time:number|null)=>void;markerScope?:string }
export interface DirectChart extends ChartData {
 exec(command:{cmd:'getState'}):Promise<AgentResult<AgentState>>;exec(command:AgentCommand):Promise<AgentResult>;
 element:HTMLDivElement;
 ready:Promise<DirectChart>;info:DatafeedInfo|undefined;interval:string;gaps:DataGap[];
 replay:ReplayAPI;searchSymbols(query?:string):Promise<void>;effects:EffectsAPI;walletFlow:WalletFlowApi;plugins:ChartPlugins;drawings:DrawingApi;
 applyOptions(options:{appearance:ChartAppearance}):Promise<DirectChart>;setInterval(value:string):Promise<DirectChart>;setTheme(theme:'dark'|'light'|'default'):void;setDatafeed(feed:string|Datafeed|null,options?:HistoryOptions):Promise<DirectChart>;
 screenshot(type?:string,quality?:number):string;
 addEventListener(type:string,listener:EventListenerOrEventListenerObject,options?:boolean|AddEventListenerOptions):void;
 removeEventListener(type:string,listener:EventListenerOrEventListenerObject,options?:boolean|EventListenerOptions):void;
 backtest:BacktestAPI;
 scripts:ScriptAPI;indicators:ChartIndicators;
 registerProtectedRect(key:string,rect:ProtectedRect|(()=>ProtectedRect|undefined)):()=>void;
 protectedRects():ProtectedRect[];
 fadeMarkers(value:boolean):void;
 setVisibleRange(key:'reset'|'all'|'30'|'60'|30|60|{bars:number;end?:number}):void;
 setPaneVisible(key:string,visible:boolean):void;
 setLoading(value:boolean):void;
 setHistoryNote(text:string):void;
 inspectTime(time:number|null):boolean;
 setAlertBaseline(price:number):void;
 pushAlertTick(event:AlertTick):PriceAlert[];
 readonly paper:PaperAPI;configureCrypto(options:CryptoOptions):Promise<unknown>;readonly watchlist:WatchlistAPI;layout?:LayoutController;alerts:AlertApi&(()=>PriceAlert[]);
}
/** The mountChart export lives at lumen-ohlcv/direct (not the iframe entry). */
export type MountChart=(container:HTMLElement,options?:MountChartOptions)=>DirectChart;

/** Opt-in browser data sources. Existing ETH gateway transport remains independent. */
export interface DatafeedInfo {minMove?:number;minQty?:number;qtyStep?:number;baseSymbol?:string; capabilities?:{subMinute?:boolean};intervalSources?:Record<string,'native'|'aggregated'>;synthetic?:boolean;name?:string;source?:string;symbol:string;priceScale:number;intervals:string[]}
export interface HistoryRequest {interval:string;from:number;to:number;limit:number}
export interface HistoryOptions {from?:number;to?:number;limit?:number}
export interface SecurityBarsRequest {symbol:string;resolution:string;from:number;to:number}
export interface Datafeed { getBondingCurve?:(symbol:string)=>BondingCurve|Promise<BondingCurve>;subscribeBondingCurve?:(symbol:string,onValue:(value:BondingCurve)=>void)=>(()=>void);getSecurityBars?(request:SecurityBarsRequest):Promise<Candle[]>;searchSymbols?(query:string,options:{signal:AbortSignal}):Promise<SymbolInfo[]>;forSymbol?(symbol:string):Datafeed|Promise<Datafeed>;info():DatafeedInfo;history(request:HistoryRequest):Promise<Candle[]>;subscribe(request:{interval:string},onBar:(bar:Candle)=>void,onTrade?:(trade:Trade|WalletFlowTrade)=>void):()=>void}
export interface DataGap {from:number;to:number;missing:number}
export function registerDatafeed(id:string,feed:Datafeed):string;
export function unregisterDatafeed(id:string):boolean;
export function listDatafeeds():string[];
export type DataPoint=[time:number,price:number];
export interface PluginView {
 from:number;to:number;intervalMs:number;start:number;end:number;count:number;width:number;top:number;bottom:number;low:number;high:number;step:number;
 project(point:DataPoint):{x:number;y:number};unproject(point:{x:number;y:number}):DataPoint;color(token:string):string;
}
export interface PluginLine {from:DataPoint;to:DataPoint;color?:string;width?:number;dashed?:boolean}
export interface PluginZone {from:DataPoint;to:DataPoint;color?:string;opacity?:number}
export interface PluginMarker {time:number;price:number;label?:string;color?:string;size?:number}
export interface PluginOverlay {
 lines?:PluginLine[];zones?:PluginZone[];markers?:PluginMarker[];
 draw?:(ctx:CanvasRenderingContext2D,view:PluginView)=>ProtectedRect[]|void;
 protectedRects?:ProtectedRect[]|((view:PluginView)=>ProtectedRect[]);
}
export interface CrosshairEvent {time:number;price:number|null;x:number;y:number|null}
export interface RangeEvent {from:number;to:number;count:number;intervalMs:number}
export interface PluginEvents {crosshair:CrosshairEvent|null;range:RangeEvent;bar:{bar:Candle|null;historical:boolean;count:number};trade:{trade:Trade|WalletFlowTrade;historical:boolean}}
export interface ChartEvents extends PluginEvents {paper:{type:string;state:PaperState;order?:PaperOrder;trade?:PaperTrade};replay:ReplayState;backtest:BacktestResult;sweep:SweepResult;gap:{symbol:string;interval:string;gaps:DataGap[]};ready:{info:DatafeedInfo;interval:string;count:number};error:{source:string;message:string;plugin?:string;error?:unknown};intervalrequest:{interval:string;intervalMs:number}}
export type Dispose=()=>void;
export interface PluginApi {
 addOverlay(overlay:PluginOverlay):Dispose;
 addMarkers(markers:PluginMarker[]):Dispose;
 on<K extends keyof PluginEvents>(event:K,callback:(detail:PluginEvents[K])=>void):Dispose;
 /** Added to the chart's settings toolbar, including its mobile sheet. */
 addToolbarButton(button:{label:string;onClick:(event:MouseEvent)=>void}):Dispose;
 dispose():void;
}
export interface Plugin {id:string;setup(api:PluginApi):void|Dispose|{dispose:Dispose}}
export interface ChartPlugins {use(plugin:Plugin):{id:string;dispose:Dispose};remove(id:string):boolean;list():string[]}
export interface AlertIndicatorRef {id:string;params?:IndicatorParams;output?:string}
export interface AlertOptions {kind?:'price'|'indicator'|'drawing';left?:'price'|AlertIndicatorRef;right?:number|AlertIndicatorRef;drawing?:number;mode?:'intrabar'|'close';tolerance?:number;toleranceUnit?:'ticks'|'percent';repeat?:boolean;cooldown?:number;alarm?:boolean;volume?:number;maxRing?:number;webhook?:{enabled:boolean;url:string;template:string;contentType?:'text/plain'|'application/json';timeout?:number;perMinute?:number}}
export interface AlertApi {open():Promise<void>;createAdvanced(spec:{price?:number;condition?:'up'|'down'|'touch';options:AlertOptions}):Promise<PriceAlert>;configure(id:string,options:AlertOptions):Promise<AlertOptions>;setDefaults(options:AlertOptions):Promise<AlertOptions>;export(options?:{includeSecrets?:boolean}):Promise<string>;import(json:string,options?:{mode?:'merge'|'replace'}):Promise<PriceAlert[]>;alarm(action:'unlock'|'dismiss'|'snooze',id?:string,minutes?:5|15|60):Promise<unknown>;list():PriceAlert[];create(price:number,condition?:'up'|'down'|'touch'):PriceAlert|null;remove(id:string):boolean;rearm(id:string):boolean;setCondition(id:string,condition:'up'|'down'|'touch'):boolean}
export type DrawingKind='趋势线'|'水平线'|'垂直线'|'射线'|'延长线'|'水平射线'|'交叉线'|'信息线'|'趋势角'|'路径'|'折线'|'曲线'|'双曲线'|'不相交通道'|'平顶底通道'|'斐波那契'|'平行通道'|'安德鲁斯叉'|'斐波扩展'|'斐波时间'|'江恩扇'|'江恩箱'|'希夫叉'|'改良希夫叉'|'内叉'|'叉形扇'|'斐波速度扇'|'斐波速度弧'|'斐波圆'|'趋势斐波时间'|'斐波通道'|'斐波楔形'|'江恩正方'|'斐波螺旋'|'固定比例江恩方'|'锚定VWAP'|'艾略特推动浪'|'艾略特调整浪'|'XABCD谐波'|'ABCD形态'|'三驱动'|'头肩形态'|'三角整理'|'Cypher形态'|'艾略特三角浪'|'艾略特组合浪'|'周期线'|'正弦线'|'时间周期弧'|'艾略特三组合浪'|'矩形整理'|'矩形'|'椭圆'|'三角形'|'画笔'|'荧光笔'|'圆形'|'旋转矩形'|'圆弧'|'文字'|'气泡标注'|'价格标签'|'价格便签'|'旗标'|'注释框'|'箭头'|'箭头标记'|'向上箭头'|'向下箭头'|'向左箭头'|'向右箭头'|'勾号'|'叉号'|'星标'|'双向箭头'|'测量'|'多头仓位'|'空头仓位'|'日期范围'|'日期价格范围'|'回归趋势'|'预测轨迹'|'价格投射'|'K线复制'|'回归置信通道'|'价格范围'|'固定范围成交量分布'|'锚定成交量分布'|'区间最大回撤'|'区间分位带';
export type DrawingShape=[DrawingKind,DataPoint,DataPoint,unknown?,{color:'accent'|'up'|'down'|'ink'|'study-3';style:'solid'|'dashed';width?:1|2|3|4;locked?:boolean;hidden?:boolean;levels?:number[]}?];
export interface DrawingSnapshot {version:3;drawings:DrawingShape[]}
export interface DrawingApi {subscribe?(callback:()=>void):Dispose;export():DrawingSnapshot;import(snapshot:DrawingSnapshot|{version:2;drawings:DrawingShape[]}):void}
export interface ChartOptions extends MountChartOptions {}
/** Direct renderer facade. The iframe createChart API remains its smaller legacy API. */
export class Chart extends EventTarget implements ChartData {
 exec(command:{cmd:'getState'}):Promise<AgentResult<AgentState>>;exec(command:AgentCommand):Promise<AgentResult>;
 constructor(container:HTMLElement,options?:ChartOptions);
 readonly element:HTMLDivElement;readonly ready:Promise<Chart>;readonly info:DatafeedInfo|undefined;readonly interval:string;readonly gaps:DataGap[];
 readonly replay:ReplayAPI;searchSymbols(query?:string):Promise<void>;readonly effects:EffectsAPI;readonly backtest:BacktestAPI;readonly walletFlow:WalletFlowApi;readonly scripts:ScriptAPI;readonly indicators:ChartIndicators;readonly paper:PaperAPI;configureCrypto(options:CryptoOptions):Promise<unknown>;readonly watchlist:WatchlistAPI;readonly layout?:LayoutController;readonly plugins:ChartPlugins;readonly alerts:AlertApi;readonly drawings:DrawingApi;
 setData(rows:readonly Candle[],title?:string,options?:DataOptions):void;
 update(bar:Candle):void;setTrades(trades:readonly Trade[]):void;setMetrics(metrics:Metrics):void;
 inspectTime(time:number|null):boolean;
 setVisibleRange(key:'reset'|'all'|'30'|'60'|{bars:number;end?:number}):void;
 applyOptions(options:{appearance:ChartAppearance}):Promise<this>;
 setInterval(interval:string):Promise<Chart>;setTheme(theme:'dark'|'light'|'default'):void;
 setDatafeed(feed:string|Datafeed|null,options?:HistoryOptions):Promise<Chart>;
 setAlertBaseline(price:number):void;pushAlertTick(event:AlertTick):PriceAlert[];
 screenshot(type?:string,quality?:number):string;destroy():void;
 addEventListener<K extends keyof ChartEvents>(type:K,listener:(event:CustomEvent<ChartEvents[K]>)=>void,options?:boolean|AddEventListenerOptions):void;
 addEventListener(type:string,listener:EventListenerOrEventListenerObject|null,options?:boolean|AddEventListenerOptions):void;
}
declare const Lumen:Readonly<{Chart:typeof Chart;mountChart:MountChart;mountLayout:typeof mountLayout;registerDatafeed:typeof registerDatafeed;unregisterDatafeed:typeof unregisterDatafeed;listDatafeeds:typeof listDatafeeds;registerIndicator:typeof registerIndicator;unregisterIndicator:typeof unregisterIndicator;listIndicators:typeof listIndicators;loadBuiltinIndicators:typeof loadBuiltinIndicators}>;
export default Lumen;

export interface WalletFlowTrade {
 time:number;price:number;size:number;side:'buy'|'sell';wallet:string;
 tx?:string;chain?:string;logIndex?:number;id?:string|number;labels?:string[];usd?:number;
 walletId?:string;avatar?:string;avatarUrl?:string;image?:string;source?:TradeSource;
}
export interface NormalizedFlowTrade extends WalletFlowTrade {chain:string;labels:string[]}
export interface WalletFlowOptions {enabled?:boolean;unit?:'usd'|'base';quoteIsUsd?:boolean;whaleUsd?:number;watched?:string[];trades?:WalletFlowTrade[]}
export interface WalletFlowFilter {group:'all'|'whale'|'watched'|'custom';label:string;minUsd:number}
export interface WalletFlowApi {
 addTrades(trades:WalletFlowTrade[]):number;
 replaceTrades(trades:WalletFlowTrade[]):number;
 clear():void;list():NormalizedFlowTrade[];filtered():NormalizedFlowTrade[];
 readonly count:number;readonly filter:WalletFlowFilter;
 readonly options:Required<Omit<WalletFlowOptions,'trades'>>;
 setFilter(filter:Partial<WalletFlowFilter>):void;
 configure(options:Omit<WalletFlowOptions,'trades'>):void;
 setWatched(wallets:string[]):void;
}

export interface AgentBridgeOptions {origin?:string[];readOnly?:boolean;id?:string}
export interface AgentState {symbol:string;interval:string;lastPrice:number|null;range:{from:number|null;to:number|null;bars:number;count:number};indicators:ReturnType<ChartIndicators['list']>;drawings:DrawingSnapshot;alerts:PriceAlert[]}
export type AgentCommand=
 |{cmd:'alerts.create';price:number;condition?:'up'|'down'|'touch';options:AlertOptions}|{cmd:'alerts.configure';id:string;options:AlertOptions}|{cmd:'alerts.export';includeSecrets?:boolean}|{cmd:'alerts.import';json:string;mode?:'merge'|'replace'}
 |{cmd:'paper.modify';id:string;price:number}|{cmd:'paper.undo'}|{cmd:'paper.state'}|{cmd:'paper.place';order:PaperOrderInput}|{cmd:'paper.cancel';id:string}|{cmd:'paper.close';quantity?:number}|{cmd:'paper.reset';initialBalance?:number}
 |{cmd:'watchlist.export';format?:'txt'|'csv'|'json'}|{cmd:'watchlist.import';source:string;format?:'txt'|'csv'|'json';mode?:'merge'|'replace'}|{cmd:'layout.export'}|{cmd:'layout.import';source:string;mode?:'merge'|'replace'}|{cmd:'layout.set';preset:string}
 |{cmd:'script.analyze';source:string}|{cmd:'script.alerts.list'}|{cmd:'script.alerts.set';key:string;condition:number;enabled:boolean;mode?:ScriptAlertMode}
 |{cmd:'script.backtest';key:string}
 |{cmd:'script.add';source:string;inputs?:IndicatorParams}|{cmd:'script.list'}|{cmd:'script.remove';key:string}
 |{cmd:'replayStart';time:number}|{cmd:'replayStep'|'replayPause'|'replayStop'}|{cmd:'replayPlay';speed?:number}
 |({cmd:'backtest'}&AgentBacktestOptions)|({cmd:'sweep';grid:Record<string,IndicatorValue[]>}&AgentBacktestOptions)
 |{cmd:'getState'|'listCommands'}
 |{cmd:'setTimeframe';interval:'1m'|'5m'|'15m'|'1h'|'4h'|'1d'}
 |{cmd:'setRange';bars:number;end?:number}|{cmd:'setRange';from:number;to:number}
 |{cmd:'scrollToTime';time:number}
 |{cmd:'addIndicator';id:string;params?:IndicatorParams}|{cmd:'removeIndicator';key:string}|{cmd:'updateIndicator';key:string;params:IndicatorParams}
 |{cmd:'drawLine';kind:'trendline'|'horizontal'|'ray'|'rectangle';points:DataPoint[];color?:'accent'|'up'|'down'|'ink'|'study-3';style?:'solid'|'dashed'}
 |{cmd:'removeDrawing';index:number}
 |{cmd:'placePosition';side:'long'|'short';time:number;endTime:number;entry:number;tp:number;sl:number;account?:number;risk?:number}
 |{cmd:'setAlert';price:number;condition?:'up'|'down'|'touch'}|{cmd:'removeAlert';id:string}
 |{cmd:'setAppearance';appearance:ChartAppearance}|{cmd:'setTheme';theme:'dark'|'light'|'default'}|{cmd:'screenshot';type?:'image/png'|'image/jpeg'|'image/webp';quality?:number};
export type AgentResult<T=unknown>={ok:true;data:T}|{ok:false;error:{code:string;message:string;path:string}};


export interface BacktestPosition {side:'long'|'short';quantity:number;entryTime:number;entryIndex:number;entryPrice:number;entryFee:number}
export interface BacktestContext {readonly i:number;readonly length:number;readonly bar:Readonly<Candle>;readonly params:Readonly<IndicatorParams>;readonly position:Readonly<BacktestPosition>|null;readonly equity:number;barAt(index:number):Readonly<Candle>;open(index?:number):number;high(index?:number):number;low(index?:number):number;price(index?:number):number;volume(index?:number):number;time(index?:number):number;indicator(id:string,params?:IndicatorParams,output?:string,index?:number):number;long(quantity?:number):void;short(quantity?:number):void;close():void}
export type BacktestStrategy=(ctx:BacktestContext)=>void;
export interface AgentBacktestOptions {strategy?:string;params?:IndicatorParams;fees?:number|{bps:number}|{fraction:number};slippage?:number;initialCapital?:number;size?:number;periodsPerYear?:number}
export interface BacktestOptions extends Omit<AgentBacktestOptions,'strategy'> {strategy?:string|BacktestStrategy;signal?:AbortSignal;onProgress?:(fraction:number)=>void}
export interface SweepOptions extends Omit<BacktestOptions,'onProgress'> {grid:Record<string,IndicatorValue[]>;onProgress?:(progress:{completed:number;total:number})=>void}
export interface BacktestStats {netProfit:number;netPercent:number;winRate:number;maxDrawdown:number;maxDrawdownAmount:number;sharpe:number|null;sharpePeriods:number;sharpePeriod:"UTC day";sharpeReason:string|null;profitFactor:number|null;profitFactorInfinite:boolean;tradeCount:number;grossProfit:number;grossLoss:number;periodsPerYear:number}
export interface BacktestTrade extends BacktestPosition {exitTime:number;exitIndex:number;exitPrice:number;exitFee:number;fees:number;pnl:number;returnPercent:number;reason:'signal'|'reverse'|'end'}
export interface BacktestResult {strategy:string;params:IndicatorParams;initialCapital:number;intervalMs:number;fees:number;slippage:number;size:number;trades:BacktestTrade[];equity:{time:number;equity:number}[];events:{time:number;price:number;index:number;side:'buy'|'sell';action:string}[];stats:BacktestStats;assumptions:Record<string,string|boolean>}
export interface SweepResult {keys:string[];grid:Record<string,IndicatorValue[]>;cells:({params:IndicatorParams;stats:BacktestStats;valid?:true}|{params:IndicatorParams;stats:null;valid:false;reason:string})[];total:number;execution:'worker'|'cooperative'}
export interface BacktestAPI {(options?:BacktestOptions):Promise<BacktestResult>;sweep(options:SweepOptions):Promise<SweepResult>;cancel():void;clear():void;show():Promise<void>;register(id:string,strategy:BacktestStrategy):Promise<string>;strategies():Promise<string[]>}
export interface WatchlistEntry {symbol:string;section:string;unknown:boolean}
export interface WatchlistResult {entries:WatchlistEntry[];duplicates:number;unknown:string[];count?:number}
export interface WatchlistAPI {list():Promise<WatchlistEntry[]>;preview(source:string,options?:{format?:'txt'|'csv'|'json'}):Promise<WatchlistResult>;export(options?:{format?:'txt'|'csv'|'json'}):Promise<string>;import(source:string,options?:{format?:'txt'|'csv'|'json';mode?:'merge'|'replace'}):Promise<WatchlistResult>;open():Promise<void>}
export interface LayoutGrid {id:string;name:string;rows:number;cols:number;areas:number[][]}
export interface LayoutCell {symbol:string;interval:string;group?:'A'|'B'|'C'|'off';range?:{from:number;to:number};drawings?:Record<string,DrawingSnapshot>}
export interface LayoutState {version:3;layout:number;preset:string;grid:LayoutGrid;weights:{rows:number[];cols:number[]};sync:{crosshair:boolean;range:boolean;symbol:boolean;interval:boolean;drawings:boolean};syncRange:boolean;cells:LayoutCell[]}
export interface LayoutOptions {feeds:Record<string,Datafeed|string|((context:{cell:number;symbol:string})=>Datafeed|Promise<Datafeed>)>;cells?:LayoutCell[];layout?:number|string;syncRange?:boolean;storageKey?:string;storage?:Pick<Storage,'getItem'|'setItem'>;onChart?:(chart:Chart,cell:{cell:number;symbol:string})=>void|Promise<void>}
export interface LayoutController {readonly charts:Chart[];readonly panes:(LayoutCell&{index:number;active:boolean;paused:boolean})[];readonly state:LayoutState;setLayout(preset:number|string|LayoutGrid):Promise<void>;setCell(index:number,cell:LayoutCell):Promise<void>;focus(index:number):void;maximize(index:number|null):Promise<void>;setRangeSync(value:boolean):void;setGroup(index:number,group:'A'|'B'|'C'|'off'):void;setSync(sync:Partial<LayoutState['sync']>):void;setSplits(weights:{rows:number[];cols:number[]}):void;export():string;import(source:string,options?:{mode?:'merge'|'replace'}):Promise<LayoutState>;refreshVisibility():Promise<void>;destroy():void}
export function mountLayout(container:HTMLElement,options:LayoutOptions):Promise<LayoutController>;

export interface EffectsAPI {ready():Promise<unknown>;configure(options:{effects?:boolean;animations?:boolean}):Promise<void>;freeze(milliseconds:number|null):Promise<void>;replay():Promise<void>}

export interface ScriptDiagnostic {code:string;message:string;line:number;col:number}
export interface ScriptCompatibilityEntry {line:number;col:number;code:string;message:string;snippet:string;severity:'error'|'warning'|'info';suggestion:string}
export interface LocalLibrary {nextVersion?:number;namespace:string;name:string;version:number;source:string;exports:{name:string;kind:'function'|'type'|'method'}[];usedBy:string[]}
export interface ScriptAnalysis {library?:{name:string;exports:LocalLibrary['exports']}|null;imports?:{id:string;alias:string;exports:LocalLibrary['exports']}[];mode:'lumen'|'pine-compat';supported:boolean;partial:boolean;canRun:boolean;unsupported:ScriptCompatibilityEntry[];infos:ScriptCompatibilityEntry[]}
export interface ScriptCompileResult {library?:ScriptAnalysis['library'];report?:ScriptAnalysis;ok:boolean;diagnostics:ScriptDiagnostic[];name?:string;overlay?:boolean;plots?:number}
export interface ScriptDrawingObject {kind:'label'|'line'|'box'|'table';id:string|number;created:number;[key:string]:unknown}
export interface SavedScript {objects?:ScriptDrawingObject[];strategy?:boolean;key:string;name:string;source:string;inputs:IndicatorParams;error:ScriptDiagnostic|null;ready:boolean;indicator?:string;conditions?:ScriptCondition[];marks:number;computedTime?:number}
export type ScriptAlertMode='once_per_bar_close'|'once_per_bar'|'once';
export interface ScriptCondition {condition:number;title:string;message:string;freq:ScriptAlertMode;direct:boolean}
export interface ScriptAlert {key:string;script:string;condition:number;title:string;message:string;enabled:boolean;mode:ScriptAlertMode;status:'armed'|'triggered';createdAt:number;triggeredAt:number|null;firedBar:number|null}
export interface ScriptAlerts {list():ScriptAlert[];set(key:string,condition:number,options?:{enabled?:boolean;mode?:ScriptAlertMode;requestNotification?:boolean}):Promise<Omit<ScriptAlert,'key'|'script'|'title'|'message'>>}
export interface ScriptAPI {readonly libraries:{list():LocalLibrary[];save(source:string,options?:{namespace?:string;version?:number}):Promise<LocalLibrary>;remove(id:string,options?:{force?:boolean}):Promise<{removed:boolean;dependents:string[];warning?:string}>};import(bundle:string):Promise<string>;analyze(source:string):Promise<ScriptAnalysis>;backtest(key:string):Promise<ScriptBacktestResult>;readonly alerts:ScriptAlerts;add(source:string,options?:{inputs?:IndicatorParams}):string;update(key:string,source:string,options?:{inputs?:IndicatorParams}):Promise<string>;remove(key:string):Promise<boolean>;list():SavedScript[];compile(source:string):Promise<ScriptCompileResult>;ready():Promise<SavedScript[]>;open(key?:string):Promise<void>;export(key:string,options?:{includeLibraries?:boolean}):Promise<string>}

/** Script strategies use next-open/resting-order fills, unlike the legacy JS backtest. */
export interface ScriptBacktestResult extends Omit<BacktestResult,'trades'|'stats'|'assumptions'> {trades:(Omit<BacktestTrade,'reason'>&{id:string;reason:'signal'|'reverse'|'stop'|'limit'})[];stats:BacktestStats&{averageTrade:number;largestWin:number;largestLoss:number;commissionPaid:number};commission:{type:'percent'|'cash_per_order';value:number;paid:number};openPositions:(Omit<BacktestPosition,'side'>&{id:string;sign:1|-1})[];assumptions:Record<string,string|boolean|number>}

/** All paper methods are local simulations, never exchange orders. Fractions, not percentages. */
export interface PaperSettings {initialBalance?:number;maker?:number;taker?:number;slippage?:number}
export interface PaperOrderInput {side:'buy'|'sell';type?:'market'|'limit'|'stop';sizeMode?:'quantity'|'usd'|'percent';quantity:number;price?:number;leverage?:number;tp?:number|null;sl?:number|null}
export interface PaperOrder {id:string;side:'buy'|'sell';type:'market'|'limit'|'stop';sizeMode:'quantity'|'usd'|'percent';quantity:number;price:number;leverage:number;tp:number|null;sl:number|null;createdTime:number;status:'pending'|'filled'|'canceled'|'rejected';fillPrice?:number;fillTime?:number;reason?:string}
export interface PaperPosition {side:'buy'|'sell';quantity:number;entry:number;entryFee:number;entryTime:number;leverage:number;tp:number|null;sl:number|null;liquidation:number}
export interface PaperTrade {id:string;side:'buy'|'sell';quantity:number;entry:number;exit:number;entryTime:number;exitTime:number;pnl:number;fees:number;reason:string}
export interface PaperState {version:1;settings:Required<PaperSettings>;balance:number;equity:number;unrealized:number;realized:number;margin:number;available:number;position:PaperPosition|null;orders:PaperOrder[];history:PaperTrade[];last:Candle|null;next:number}
export interface PaperAPI {open():Promise<void>;modify(id:string,change:{price:number}):Promise<PaperOrder>;undo():Promise<void>;place(order:PaperOrderInput):Promise<PaperOrder>;cancel(id:string):Promise<PaperOrder>;close(quantity?:number):Promise<PaperTrade>;closeAll():Promise<PaperTrade|null>;reverse():Promise<PaperOrder>;setProtection(levels:{tp?:number|null;sl?:number|null}):Promise<void>;reset(settings?:PaperSettings):Promise<PaperState>;state():Promise<PaperState>;export():Promise<string>;import(source:string):Promise<PaperState>;csv():Promise<string>}
export interface BondingCurve {progress:number;marketCap?:number;graduationCap?:number;raised?:number;target?:number;status:'active'|'graduated';updatedAt:number}
export interface CryptoOptions {locale?:'zh'|'en';paper?:boolean|PaperSettings;bonding?:boolean;stale?:boolean|{threshold:number};intervals?:boolean;mode?:'live'|'offline'|'paused'}
