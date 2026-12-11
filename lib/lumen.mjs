import {mountChart,registerDatafeed,unregisterDatafeed,listDatafeeds,registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators} from '../dist/direct.mjs';
import {createChartClass} from '../src/chart-facade.mjs';
export const Chart=createChartClass(mountChart);
export async function mountLayout(container,options){const module=await import('../dist/direct-layout.mjs');return module.mountLayout(container,{...options,Chart});}
export {mountChart,registerDatafeed,unregisterDatafeed,listDatafeeds,registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators};
export default Object.freeze({Chart,mountChart,mountLayout,registerDatafeed,unregisterDatafeed,listDatafeeds,registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators});
