// Intl formats a Number's shortest decimal representation. Rounding its exact
// binary expansion with toFixed would turn e.g. 1.005 into "1.00".
const formats=[];
function grouped(integer){return integer.length<4?integer:integer.replace(/\B(?=(\d{3})+(?!\d))/g,',');}
export function priceFormatter(precision){
 if(formats[precision]&&Number.isInteger(precision))return formats[precision];
 let intl;
 const native=()=>intl??=new Intl.NumberFormat('en-US',{minimumFractionDigits:precision,maximumFractionDigits:precision});
 if(!Number.isInteger(precision)||precision<0||precision>8)return native();
 return formats[precision]={resolvedOptions:()=>native().resolvedOptions(),format(value){
  if(typeof value!=='number')return native().format(value);
  const abs=Math.abs(value);
  if(!(abs<1e21))return native().format(value);
  const sign=value<0||Object.is(value,-0)?'-':'';
  // Already-quantized cents are the most frequent live quote.
  if(precision===2&&abs<1e9){
   const cents=Math.round(abs*100);
   if(cents/100===abs)return sign+grouped(String(Math.floor(cents/100)))+'.'+String(cents%100).padStart(2,'0');
  }
  const decimal=String(abs),e=decimal.indexOf('e');
  const mantissa=e<0?decimal:decimal.slice(0,e),dot=mantissa.indexOf('.');
  const integer=dot<0?mantissa:mantissa.slice(0,dot),fraction=dot<0?'':mantissa.slice(dot+1);
  if(e<0&&fraction.length<=precision)return sign+grouped(integer)+(precision?'.'+fraction.padEnd(precision,'0'):'');
  const digits=integer+fraction;
  const end=(dot<0?mantissa.length:dot)+(e<0?0:Number(decimal.slice(e+1)))+precision;
  let units=digits.slice(0,Math.max(0,end)).padEnd(end,'0');
  if(digits[end]>='5')units=String(units.length<16?Number(units)+1:BigInt(units)+1n);
  units=units.padStart(precision+1,'0');
  const point=units.length-precision;
  return sign+grouped(units.slice(0,point))+(precision?'.'+units.slice(point):'');
 }};
}
export const createDecimalPriceFormatter=()=>priceFormatter(2).format;
