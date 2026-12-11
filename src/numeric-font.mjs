const cache=new Map();
export const SANS_NUMERIC='Arial, Helvetica, sans-serif';
export const MONO_NUMERIC=SANS_NUMERIC; // compatibility alias; fallback is intentionally sans
// Canvas font shorthand cannot request OpenType tabular-nums. Measure each font
// once and fall back to a tabular sans face when its default digits are uneven.
export function numericMetrics(ctx,sans,size=11){
 const key=size+'|'+sans;if(cache.has(key))return cache.get(key);
 const before=ctx.font,preferred=size+'px '+sans;ctx.font=preferred;
 const widths=Array.from('0123456789',c=>ctx.measureText?.(c).width??0),equal=Math.max(...widths)-Math.min(...widths)<.05&&widths[0]>0;
 const font=equal?preferred:size+'px '+SANS_NUMERIC;ctx.font=font;
 const result={font,digitWidth:ctx.measureText?.('0').width??size*.6,tabular:true};ctx.font=before;cache.set(key,result);return result;
}
export const numericFont=(ctx,sans,size=11)=>numericMetrics(ctx,sans,size).font;
