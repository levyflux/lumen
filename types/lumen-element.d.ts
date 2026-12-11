import type {Chart,BacktestAPI,EffectsAPI,HistoryOptions,Datafeed,Candle,DataOptions,Trade,Metrics,ChartIndicators,ChartPlugins,AlertApi,DrawingApi,WalletFlowApi,AgentBridgeOptions,AgentCommand,AgentResult,AgentState} from './lumen.js';
export interface LumenChartElement extends HTMLElement {
 readonly chart:Chart|null;readonly ready:Promise<Chart|void>;
 agentBridge?:AgentBridgeOptions;exec(command:{cmd:'getState'}):Promise<AgentResult<AgentState>>;exec(command:AgentCommand):Promise<AgentResult>;
 symbols?:import("./lumen.js").SymbolInfo[]|(()=>import("./lumen.js").SymbolInfo[]);onSymbolChange?:import("./lumen.js").MountChartOptions["onSymbolChange"];datafeed:string|Datafeed|undefined;history?:HistoryOptions;
 readonly replay:import("./lumen.js").ReplayAPI;searchSymbols(query?:string):Promise<void>;readonly effects:EffectsAPI;readonly backtest:BacktestAPI;readonly walletFlow:WalletFlowApi;readonly scripts:import('./lumen.js').ScriptAPI;readonly indicators:ChartIndicators;readonly plugins:ChartPlugins;readonly alerts:AlertApi;readonly drawings:DrawingApi;
 setData(rows:readonly Candle[],title?:string,options?:DataOptions):void;update(bar:Candle):void;setTrades(trades:readonly Trade[]):void;setMetrics(metrics:Metrics):void;
 applyOptions(options:{appearance:import("./lumen.js").ChartAppearance}):Promise<Chart>;
 setInterval(interval:string):Promise<Chart|void>;setTheme(theme:'dark'|'light'|'default'):void;screenshot(type?:string,quality?:number):string;destroy():void;
}
export function createLumenElementClass(Base:typeof HTMLElement,ChartClass?:typeof Chart):CustomElementConstructor&{new():LumenChartElement};
export function defineLumenElement(registry?:CustomElementRegistry,Base?:typeof HTMLElement):(CustomElementConstructor&{new():LumenChartElement})|null;
export const LumenElement:ReturnType<typeof defineLumenElement>;
declare global {interface HTMLElementTagNameMap {'lumen-chart':LumenChartElement}}
