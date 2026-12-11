import {createFirstChartMount} from './first-chart-runtime.mjs';
// Keep the neutral canvas mounted while the workspace, its base language
// catalog and template load together. All three start after the first paint.
export const mountChart=createFirstChartMount(()=>Promise.all([
 import('lumen:workspace'),
 import('./ui-i18n.mjs'),
 import('./direct-assets.mjs'),
 ...importWorkspaceDependencies()
]).then(([workspace,language])=>({mountChart:(host,options)=>workspace.mountChart(host,options,language.bindLanguage)})));
export {formatVolume} from './volume-format.mjs';
export {flashNumberChange} from './number-flash.mjs';
export {registerIndicator,unregisterIndicator,listIndicators,loadBuiltinIndicators} from './indicator-registry.mjs';
export {registerDatafeed,unregisterDatafeed,listDatafeeds} from './datafeeds.mjs';
export {paintIdenticon,identiconData} from './identicon.mjs';
