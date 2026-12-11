import {parseCSV} from '../plugins/csv-feed.mjs';
import {recordedFeed} from '../agent/sample-feed.mjs';
export const gridCells=[{symbol:'ETH · recorded',interval:'1m'},{symbol:'ETH · recorded',interval:'5m'},{symbol:'CSV · synthetic',interval:'1m'},{symbol:'CSV · synthetic',interval:'5m'}];
// CSV prices were already synthetic. Rebase ONLY this synthetic fixture's
// timestamps to the recorded window to demonstrate cross-symbol time sync.
// Neither the recorded ETH candles nor any live data are altered.
export function alignedSynthetic(csv,start){return {bars:parseCSV(csv).map((bar,i)=>({...bar,time:start+i*60000}))};}
export function syntheticFeed(record){return recordedFeed(record,{symbol:'CSV / USDC · synthetic · aligned demo UTC'});}
