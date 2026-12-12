import type {DefineComponent} from 'vue';
import type {Candle, Chart, ChartOptions, Trade} from './lumen.js';

export interface LumenChartProps {
 /** Ordered unique bars. Replacing the array calls setData; a new title resets the view. */
 data?:readonly Candle[];title?:string;trades?:readonly Trade[];theme?:'dark'|'light'|'default';
 /** Read once at mount. Change the component key to remount with new options or height. */
 options?:Omit<ChartOptions,'height'|'theme'>;height?:number|string;
 onReady?:(chart:Chart)=>void;
}
/** Exposes `chart` (a shallow ref to the Chart instance) through the component ref. */
export declare const LumenChart:DefineComponent<LumenChartProps>;
