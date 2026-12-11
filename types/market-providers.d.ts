import type {Candle,Datafeed,Chart} from './lumen.js';
export type AssetClass='stock'|'etf'|'forex'|'commodity'|'futures'|'crypto'|'index';
export interface MarketSymbol {symbol:string;name:string;exchange:string;assetClass:AssetClass;timeZone?:string;provider:string}
export interface MarketSession {symbol:string;assetClass:AssetClass;timeZone:string;exchange:string;holidayDates:string[];regular:{open:number;close:number}|null;calendar:string}
export interface MarketProvider {
 id:string;name:string;assetClasses:AssetClass[];needsKey:boolean;intervals:string[];limits:{second?:number;minute?:number;day?:number};notice:string;terms:string;docs:string;
 search(query:string,options?:{assetClass?:AssetClass;signal?:AbortSignal}):Promise<MarketSymbol[]>;
 history(options:{symbol:string;interval:string;from:number;to:number;assetClass?:AssetClass;signal?:AbortSignal}):Promise<Candle[]>;
 subscribe?(symbol:string,interval:string,onBar:(bar:Candle)=>void,options?:{seed?:Candle;onStatus?:(error:Error)=>void}):()=>void;
 session(symbol:string):MarketSession;test():Promise<unknown>;remaining():{day:number|null;resetAt:number}|null;close():void;
}
export interface MarketProviderManager {keys:{get(id:string):string;set(id:string,key:string):void;remove(id:string):void};configured():string[];get(id:'twelve'|'alpha'|'massive'|'finnhub'):Promise<MarketProvider>;close():Promise<void>}
export interface MarketImportOptions {format?:'csv'|'json';timeZone?:string;assetClass?:AssetClass;symbol?:string;interval?:string;maxBytes?:number;worker?:boolean;onProgress?:(progress:{bytes:number;rows:number;errors:number})=>void}
export interface MarketImportResult {rows:Candle[];errors:{line:number;reason:string}[];errorCount:number;truncatedErrors:number;duplicates:number;bytes:number;symbol:string;interval:string;assetClass:AssetClass;timeZone:string}
export function createMarketProviders(options?:{storage?:Storage;fetch?:typeof fetch;WebSocket?:typeof WebSocket;indexedDB?:IDBFactory;now?:()=>number;timeout?:number;retries?:number}):Promise<MarketProviderManager>;
export function parseMarketImport(input:string|Blob,options?:MarketImportOptions):Promise<MarketImportResult>;
export function createProviderFeed(provider:MarketProvider,options:{symbol:string;assetClass?:AssetClass;timeZone?:string;exchange?:string;priceScale?:number;extended?:boolean|(()=>boolean);live?:boolean;baseHistory?:Datafeed;onStatus?:(error:Error)=>void}):Promise<Datafeed>;
export function mountMarketProviders(options:{chart:Chart;container:HTMLElement;header?:HTMLElement;manager?:MarketProviderManager;onLayout?:(open:boolean)=>void}):Promise<{manager:MarketProviderManager;panel:HTMLElement;open():void;close():void;destroy():void}>;
