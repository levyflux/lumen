export const pixelWidth=(dpr=1,width=1)=>Math.max(1,Math.round(width*dpr))/dpr;
// Place the stroke's edges on physical pixels at integer/fractional DPR.
export function snapPixel(value,dpr=1,width=1){const n=Math.max(1,Math.round(width*dpr)),half=n%2/2;return (Math.round(value*dpr-half)+half)/dpr;}
export function boundaryWeight(time,interval=60000){return time%86400000===0||interval<86400000&&time%3600000===0?600:400;}
