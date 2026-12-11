import {checkedDescriptor,layoutPreset,paneCount,splitWeights} from './layout-presets.mjs';
import {validShape,normalizeShape} from './drawings.mjs';
export const LAYOUT_LIMIT=4*1024*1024;
const cleanShape=row=>{if(!validShape(row))throw TypeError('Invalid time/price drawing');const options={};for(const k of ['color','style','width','locked','hidden','text','ratio','levels','pattern'])if(row[4]?.[k]!==undefined)options[k]=structuredClone(row[4][k]);return normalizeShape([row[0],[...row[1]],[...row[2]],row[3]==null?null:typeof row[3]==='object'&&!Array.isArray(row[3])?Object.fromEntries(['tp','sl','account','risk'].filter(k=>row[3][k]!==undefined).map(k=>[k,row[3][k]])):structuredClone(row[3]),Object.keys(options).length?options:null]);};
export function checkedDrawingSnapshot(input){if(![2,3].includes(input?.version)||!Array.isArray(input.drawings))throw TypeError('Expected drawings version2/3');return {version:3,drawings:input.drawings.map(cleanShape)};}
export function readLayout(value,{defaults=[],symbols=[]}={}){if(typeof value==='string'){if(new TextEncoder().encode(value).length>LAYOUT_LIMIT)throw TypeError('Layout exceeds4MiB');try{value=JSON.parse(value);}catch{throw TypeError('Invalid layout JSON');}}if(!value||![1,2,3].includes(value.version))throw TypeError('Expected layout schema version1/2/3');const preset=value.version===1?layoutPreset(value.layout):checkedDescriptor(value.grid||layoutPreset(value.preset||value.layout||1)),count=paneCount(preset);if(!Array.isArray(value.cells)||value.cells.length>16)throw TypeError('Invalid layout cells');if(value.weights)for(const[k,n]of [['rows',preset.rows],['cols',preset.cols]])if(!Array.isArray(value.weights[k])||value.weights[k].length!==n||value.weights[k].some(v=>!Number.isFinite(v)||v<.05||v>100))throw TypeError('Invalid splitter weights');const cells=Array.from({length:16},(_,i)=>{const r=value.cells[i]||defaults[i%Math.max(1,defaults.length)]||{symbol:symbols[0]||'ETH',interval:'1m'};if(typeof r.symbol!=='string'||!r.symbol.trim()||r.symbol.length>128||typeof r.interval!=='string'||!/^\d+[smhdw]$/i.test(r.interval))throw TypeError('Invalid pane symbol/interval');if(r.range&&(!Number.isSafeInteger(r.range.from)||!Number.isSafeInteger(r.range.to)||r.range.from>r.range.to))throw TypeError('Invalid visible range');const drawings={};for(const [symbol,snapshot]of Object.entries(r.drawings||{})){if(symbol.length>128||['__proto__','constructor','prototype'].includes(symbol))throw TypeError('Unsafe drawing symbol');drawings[symbol]=checkedDrawingSnapshot(snapshot);}return {symbol:r.symbol,interval:r.interval,...(r.range&&Number.isSafeInteger(r.range.from)&&Number.isSafeInteger(r.range.to)&&r.range.from<=r.range.to?{range:{from:r.range.from,to:r.range.to}}:{}),group:typeof r.group==='string'?r.group.slice(0,32):'A',...(Object.keys(drawings).length?{drawings}:{})};});const sync={crosshair:true,range:value.syncRange===true,symbol:false,interval:false,drawings:false};for(const k of Object.keys(sync))if(typeof value.sync?.[k]==='boolean')sync[k]=value.sync[k];return {version:3,preset:preset.id,layout:count,grid:preset,weights:{rows:splitWeights(value.weights?.rows,preset.rows),cols:splitWeights(value.weights?.cols,preset.cols)},sync,syncRange:sync.range,cells};}
// Export schema fields explicitly: live range updates append fields in a different
// order from readLayout. Free-form symbol dictionaries are sorted, not pane arrays.
export function layoutJSON(state){
 const {grid,weights,sync}=state;
 const cells=state.cells.slice(0,state.layout).map(cell=>({symbol:cell.symbol,interval:cell.interval,
  ...(cell.range?{range:{from:cell.range.from,to:cell.range.to}}:{}),group:cell.group,
  ...(cell.drawings&&Object.keys(cell.drawings).length?{drawings:Object.fromEntries(Object.keys(cell.drawings).sort().map(symbol=>{
   if(['__proto__','constructor','prototype'].includes(symbol))throw TypeError('Unsafe drawing symbol');
   return [symbol,checkedDrawingSnapshot(cell.drawings[symbol])];
  }))}:{})}));
 return JSON.stringify({version:3,preset:state.preset,layout:state.layout,
  grid:{id:grid.id,name:grid.name,rows:grid.rows,cols:grid.cols,areas:grid.areas},
  weights:{rows:weights.rows,cols:weights.cols},
  sync:{crosshair:sync.crosshair,range:sync.range,symbol:sync.symbol,interval:sync.interval,drawings:sync.drawings},
  syncRange:state.syncRange,cells},null,2);
}
