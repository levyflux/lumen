// Separate dynamic boundaries keep category definitions and math out of first
// paint. loadBuiltinIndicators awaits and registers the complete catalog once.
export async function categoryIndicators(){const modules=await Promise.all([import('./averages.mjs'),import('./trend.mjs'),import('./bands.mjs'),import('./momentum.mjs'),import('./volatility.mjs'),import('./volume.mjs'),import('./support.mjs')]);return modules.flatMap(m=>[...m.indicators(),...(m.alligator?[m.alligator()]:[])]);}
