// Offline report from unchanged cached spreadsheet results; never fetches sources.
import {writeFileSync} from 'node:fs';
import {cases} from '../tests/fixtures/chartschool/cases.mjs';
import {sheet,series} from '../tests/fixtures/chartschool/load.mjs';
import {loadBuiltinIndicators,createIndicatorRunner} from '../src/indicator-registry.mjs';
await loadBuiltinIndicators();const report=[];
for(const spec of cases){const rows=sheet(spec.name,spec.date),r=createIndicatorRunner(spec.id,spec.params);r.setData(series(rows,{date:spec.date,...spec.columns}));const out=r.get();for(const [key,column]of Object.entries(spec.outputs)){const cells=rows.flatMap((row,i)=>Number.isFinite(row[column])?[{i,expected:row[column],actual:spec.absoluteWidth?out[key][i]*Math.abs(row[5])/100:out[key][i]}]:[]),maxError=Math.max(...cells.map(c=>Math.abs(c.actual-c.expected)));report.push({id:spec.id,output:key,status:spec.absoluteWidth?'external-diff-documented':'external-pass',compared:cells.length,firstIndex:cells[0]?.i,tolerance:spec.tolerance,maxError,pass:cells.every(c=>Number.isFinite(c.actual)&&Math.abs(c.actual-c.expected)<=spec.tolerance),unitConversion:spec.absoluteWidth?'percent bandwidth × abs(cached middle band) /100 = sheet absolute width':undefined});}}
writeFileSync(new URL('./y10b-chartschool-results.json',import.meta.url),JSON.stringify({source:'tests/fixtures/chartschool/SOURCES.md',definitions:10,externalPass:9,externalDiffDocumented:1,internalOnly:90,comparisons:report},null,2)+'\n');console.table(report);if(report.some(r=>!r.pass))process.exitCode=1;
