import type {PluginMarker} from './lumen.js';

/** topic0 of the Uniswap V2 and V3 Swap events. */
export declare const SWAP_TOPICS: Readonly<{v2:string;v3:string}>;
/** A log as returned by eth_getLogs. blockTimestamp (hex seconds) is needed for candles. */
export interface SwapLogLike {topics:string[];data:string;blockNumber?:string|number;logIndex?:string|number;transactionHash?:string;blockTimestamp?:string|number}
export interface DecodeSwapOptions {
 /** Token index whose price is charted (0 or 1). Default 0. */
 base?:0|1;
 decimals0:number;
 decimals1:number;
}
export interface DecodedSwap {
 /** Unix milliseconds, from blockTimestamp. */
 time:number|undefined;
 /** Quote per base: the swap's execution price. */
 price:number;
 /** Base amount, in token units. */
 amount:number;
 /** buy when the pool paid out base. */
 side:'buy'|'sell';
 blockNumber:number;
 logIndex:number;
 tx:string|undefined;
}
export declare function decodeSwapLog(log:SwapLogLike,options:DecodeSwapOptions):DecodedSwap;
/** OHLCV candles; volume is the base amount. Buckets with no swaps are omitted. */
export declare function swapsToCandles(swaps:DecodedSwap[],intervalMs:number,options?:{/** Skip swaps below this base amount. Default 0. */minAmount?:number}):{time:number;open:number;high:number;low:number;close:number;volume:number}[];
export interface SwapMarkerOptions {minAmount:number;buyColor?:string;sellColor?:string;format?:(amount:number)=>string}
export declare function swapMarkers(swaps:DecodedSwap[],options:SwapMarkerOptions):PluginMarker[];
