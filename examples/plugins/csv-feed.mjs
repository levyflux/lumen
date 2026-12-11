// CSV times are Unix milliseconds or ISO dates; gaps are retained, never filled.
export function parseCSV(text){
 const lines=text.trim().split(/\r?\n/),headers=lines.shift().split(',').map(s=>s.trim().toLowerCase());
 const required=['time','open','high','low','close','volume'];if(required.some(s=>!headers.includes(s)))throw TypeError('CSV requires '+required.join(','));
 return lines.filter(s=>s.trim()).map((line,row)=>{
  const fields=line.match(/(?:"(?:[^"]|"")*"|[^,]+|(?<=,)(?=,))/g)||[];
  if(fields.length!==headers.length)throw TypeError('CSV row '+(row+2)+' has the wrong column count');
  const record=Object.fromEntries(headers.map((key,i)=>[key,fields[i].replace(/^"|"$/g,'').replaceAll('""','"').trim()]));
  if(required.some(key=>!record[key]))throw TypeError('CSV row '+(row+2)+' has empty fields');
  return Object.fromEntries(required.map(key=>[key,key==='time'&&!/^-?\d+$/.test(record[key])?Date.parse(record[key]):Number(record[key])]));
 });
}
export function createCsvFeed(input,{symbol='CSV / USD · static demo',interval='1m',priceScale=100}={}){
 let pending;
 const load=()=>pending??=(async()=>Array.isArray(input)?input:parseCSV(typeof input==='string'?input:await input.text()))();
 return {info:()=>({symbol,priceScale,intervals:[interval]}),
  async history({interval:selected,from,to,limit}){
   if(selected!==interval)throw RangeError('CSV contains only '+interval+' candles');
   return (await load()).filter(b=>b.time>=from&&b.time<=to).slice(-limit).map(b=>({...b}));
  },
  subscribe(){return ()=>{};}
 };
}
