import {createCoreStudyCache} from './study-core.mjs';
import {legacyCalculators} from './legacy-studies.mjs';
export const createStudyCache=options=>createCoreStudyCache({...options,extend:legacyCalculators});

// Batch API remains available for standalone nodes and consumers of the calculation module.
export function studies(bars,count,{time,volumeBasis='base'}={}){
  const cache=createStudyCache({time,volumeBasis:()=>volumeBasis});
  cache.reset(bars,count);
  return Object.fromEntries(cache.keys.map(key=>[key,cache.get(key)]));
}
