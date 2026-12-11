// Shared validated packing for foundation and complete-workspace setData.
// Five scalar writes per row avoid allocating a temporary array for each bar.
import {validateCandleValues} from './data-validation.mjs';
export function packCandles(rows) {
  const count=rows.length;
  const times=new Float64Array(count+16), values=new Float64Array(times.length*5);
  for(let i=0;i<count;i++){
    const {time,open,high,low,close,volume}=rows[i];
    validateCandleValues(time,open,high,low,close,volume);
    if(i && time<=times[i-1])throw RangeError('Expected ordered unique timestamps');
    const j=i*5;
    times[i]=time;
    values[j]=open;values[j+1]=high;values[j+2]=low;values[j+3]=close;values[j+4]=volume;
  }
  return {count,times,values};
}
