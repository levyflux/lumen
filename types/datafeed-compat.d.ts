import type {Datafeed} from './lumen.js';

/** The subset of the Charting Library JS datafeed API this adapter calls. */
export interface ChartingLibraryDatafeedLike {
 onReady(callback:(configuration:{supported_resolutions?:string[]})=>void):void;
 resolveSymbol(symbolName:string,onResolve:(symbolInfo:ChartingLibrarySymbolInfoLike)=>void,onError:(reason:string)=>void,extension?:object):void;
 getBars(symbolInfo:ChartingLibrarySymbolInfoLike,resolution:string,periodParams:{from:number;to:number;countBack:number;firstDataRequest:boolean},onResult:(bars:ChartingLibraryBarLike[],meta?:{noData?:boolean;nextTime?:number})=>void,onError:(reason:string)=>void):void;
 subscribeBars(symbolInfo:ChartingLibrarySymbolInfoLike,resolution:string,onTick:(bar:ChartingLibraryBarLike)=>void,listenerGuid:string,onResetCacheNeeded:()=>void):void;
 unsubscribeBars(listenerGuid:string):void;
}
export interface ChartingLibrarySymbolInfoLike {name:string;ticker?:string;pricescale:number;supported_resolutions?:string[];[key:string]:unknown}
/** time is Unix milliseconds; volume is optional and becomes 0 when absent. */
export interface ChartingLibraryBarLike {time:number;open:number;high:number;low:number;close:number;volume?:number}
export interface ChartingLibraryAdapterOptions {
 /** Lumen intervals to offer, in order. Defaults to every supported resolution that maps to one. */
 intervals?:string[];
 /** Positive power of ten. Defaults to symbolInfo.pricescale. */
 priceScale?:number;
 /** Displayed symbol. Defaults to symbolInfo.ticker, then symbolInfo.name. */
 label?:string;
}
/** Resolves the symbol on the source feed and returns a Lumen datafeed. */
export declare function fromChartingLibraryDatafeed(source:ChartingLibraryDatafeedLike,symbol:string,options?:ChartingLibraryAdapterOptions):Promise<Datafeed>;
/** '1' -> '1m', '240' -> '4h', '1S' -> '1s', 'D' -> '1d', '1W' -> '1w'; months and ticks -> null. */
export declare function resolutionToInterval(resolution:string):string|null;
