import {scanPine,logicalRows,callArguments} from './pine-source.mjs';
// Structural syntax only. No source is executed or resolved outside this chart.
export function structureSource(m){const tokens=scanPine(m.text),rows=logicalRows(tokens),types=[],typeRanges=[],methods=[],edits=[];
 for(let i=0;i<rows.length;i++){const row=rows[i];if(row[0]?.text==='type'&&row[1]?.kind==='id'){types.push(row[1].text);let j=i+1;while(j<rows.length&&rows[j][0].col>row[0].col)j++;typeRanges.push([row[0].start,j<rows.length?rows[j][0].start:m.text.length]);}}
 const typeText=t=>t.map(x=>x.text).join('');
 for(const row of rows)if(row[0]?.text==='method'&&row[1]?.kind==='id'){const call=callArguments(row,1),first=call?.parts[0]?.tokens;if(!first||first.length<2)continue;const type=typeText(first.slice(0,-1)),name=row[1].text,fn='__method_'+name+'_'+methods.length;methods.push({name,type,fn,params:call.parts.map(p=>({name:p.tokens.at(-1).text,type:typeText(p.tokens.slice(0,-1))}))});if(first.at(-1).text==='self'){const begin=row[0].start,index=rows.indexOf(row);let end=index+1;while(end<rows.length&&rows[end][0].col>row[0].col)end++;const until=end<rows.length?rows[end][0].start:m.text.length;for(let k=0;k<tokens.length;k++)if(tokens[k].start>=begin&&tokens[k].start<until&&tokens[k].text==='self'&&tokens[k-1]?.text!=='.')edits.push({start:tokens[k].start,end:tokens[k].end,text:'__receiver_'+methods.length});}edits.push({start:row[0].start,end:row[1].start,text:''},{start:row[1].start,end:row[1].end,text:fn});}
 m.apply(edits);return {types,methods,typeRanges};
}
