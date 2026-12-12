import type {CSSProperties, ForwardRefExoticComponent, RefAttributes} from 'react';
import type {Candle, Chart, ChartOptions, Trade} from './lumen.js';

export interface LumenChartProps {
 /** Ordered unique bars. Replacing the array calls setData; a new title resets the view. */
 data?:readonly Candle[];title?:string;trades?:readonly Trade[];theme?:'dark'|'light'|'default';
 /** Read once at mount. Change the component key to remount with new options or height. */
 options?:Omit<ChartOptions,'height'|'theme'>;height?:number|string;
 onReady?:(chart:Chart)=>void;className?:string;style?:CSSProperties;
}
export declare const LumenChart:ForwardRefExoticComponent<LumenChartProps&RefAttributes<Chart|null>>;
