import type {MountChart} from './lumen.js';
export type * from './lumen.js';
export {registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators,registerDatafeed,unregisterDatafeed,listDatafeeds} from './lumen.js';
export declare const mountChart:MountChart;
export declare function formatVolume(value:number):string;
export declare function flashNumberChange(element:HTMLElement,previous:string|number,next:string|number,colors?:Partial<Record<'up'|'down',string>>):void;

export declare function identiconData(identity:string):{seed:number;hue:number;foreground:string;background:string;stops:string[]};
export declare function paintIdenticon(canvas:HTMLCanvasElement,identity:string):HTMLCanvasElement;
