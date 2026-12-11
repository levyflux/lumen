import {readFileSync} from 'node:fs';
// Cached spreadsheet results exported by the owner, not calculated expectations.
// Missing fields remain NaN: close-only sheets aren't fabricated into OHLCV.
export function sheet(name,dateColumn){const text=readFileSync(new URL('./cs-'+name+'.csv',import.meta.url),'utf8');const rows=text.trim().split(/\r?\n/).map(line=>line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(cell=>cell.replace(/^"|"$/g,'').trim()));return rows.filter(r=>r[dateColumn]!==''&&Number.isFinite(Number(r[dateColumn]))).map(r=>r.map(v=>v===''?NaN:Number(v)));}
export function series(rows,{date,open,high,low,close,volume}){const get=(r,i)=>i===undefined?NaN:r[i];return {length:rows.length,bars:Float64Array.from(rows.flatMap(r=>[get(r,open),get(r,high),get(r,low),get(r,close),get(r,volume)])),time:i=>Math.round((rows[i][date]-25569)*86400000),volumeBasis:'base'};}
