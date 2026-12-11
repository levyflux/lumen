// Every calculator reads its input from the shared candle store. The current
// bar can be replaced before the next append, so accumulators retain its prior state.
export function createCoreStudyCache({time, volumeBasis=()=> 'base',parameters={},extend}={}) {
  let bars, count=0;
  const entries=new Map();
  const close=i=>bars[5*i+3], high=i=>bars[5*i+1], low=i=>bars[5*i+2], volume=i=>bars[5*i+4];
  const sourceOffset={open:0,high:1,low:2,close:3,volume:4}[parameters.source||'close'];
  const source=i=>bars[5*i+sourceOffset];
  const typical=i=>(high(i)+low(i)+close(i))/3;
  const change=i=>i?close(i)-close(i-1):NaN;
  const range=i=>{
    const previous=i?close(i-1):close(i);
    return Math.max(high(i)-low(i),Math.abs(high(i)-previous),Math.abs(low(i)-previous));
  };

  function average(read,i,n){
    if(i<n-1)return NaN;
    let sum=0;
    for(let j=i+1-n;j<=i;j++)sum+=read(j);
    return sum/n;
  }

  function extremes(top,bottom,i,n){
    if(i<n-1)return [NaN,NaN];
    let max=-Infinity,min=Infinity;
    for(let j=i+1-n;j<=i;j++){
      max=Math.max(max,top(j));
      min=Math.min(min,bottom(j));
    }
    return [max,min];
  }

  function smoothing(n,alpha) {
    let at=-1,value=NaN,total=0,seeded=0,previous=NaN,previousTotal=0,previousSeeded=0;
    return (i,input)=>{
      if(i!==at){at=i;previous=value;previousTotal=total;previousSeeded=seeded;}
      value=previous;total=previousTotal;seeded=previousSeeded;
      if(!Number.isFinite(input))return NaN;
      if(Number.isFinite(value))value+=alpha*(input-value);
      else{
        total+=input;
        if(++seeded===n)value=total/n;
      }
      return value;
    };
  }
  const ema=n=>smoothing(n,2/(n+1)), wilder=n=>smoothing(n,1/n);

  function rsi(){
    const gain=wilder(parameters.period??14),loss=wilder(parameters.period??14);
    return i=>{
      const delta=i?source(i)-source(i-1):NaN,g=gain(i,Math.max(delta,0)),l=loss(i,Math.max(-delta,0));
      return l===0?(g===0?50:100):100-100/(1+g/l);
    };
  }

  const stoch=i=>{
    const n=parameters.period??14;if(i<n-1)return NaN;
    const last=i*5;
    let max=-Infinity,min=Infinity;
    for(let offset=last-(n-1)*5;offset<=last;offset+=5){
      max=Math.max(max,bars[offset+1]);min=Math.min(min,bars[offset+2]);
    }
    return max===min?50:100*(bars[last+3]-min)/(max-min);
  };

  const calculators={
    VOL:()=>i=>[volume(i),average(volume,i,parameters.period??20)],
    SMA:()=>i=>average(source,i,parameters.period??20),
    EMA:()=>{
      const smooth=ema(parameters.period??20);
      return i=>smooth(i,source(i));
    },
    BOLL:()=>i=>{
      const n=parameters.period??20,mean=average(source,i,n);
      let squares=0;
      for(let j=Math.max(0,i-n+1);j<=i;j++)squares+=(source(j)-mean)**2;
      const spread=(parameters.deviation??2)*Math.sqrt(squares/n);
      return [mean+spread,mean,mean-spread];
    },
    RSI:rsi,
    MACD:()=>{
      const fast=ema(parameters.fast??12),slow=ema(parameters.slow??26),signal=ema(parameters.signal??9);
      return i=>{
        const dif=fast(i,source(i))-slow(i,source(i)),dea=signal(i,dif);
        return [dif,dea,dif-dea];
      };
    },
    STOCH:()=>{
      let at=-1,current=NaN,previous=NaN,earlier=NaN;
      return i=>{
        if(i!==at){at=i;earlier=previous;previous=current;}
        current=stoch(i);
        return [current,(earlier+previous+current)/3];
      };
    },
    ATR:()=>{
      const smooth=wilder(parameters.period??14);
      return i=>smooth(i,range(i));
    },
    OBV:()=>{
      let at=-1,value=0,previous=0;
      return i=>{
        if(i!==at){at=i;previous=value;}
        value=previous+(i?Math.sign(change(i))*volume(i):0);
        return value;
      };
    },
    VWAP:()=>{
      let at=-1,session,weighted=0,total=0,previousSession,previousWeighted=0,previousTotal=0;
      return i=>{
        if(i!==at){at=i;previousSession=session;previousWeighted=weighted;previousTotal=total;}
        const timestamp=time?.(i);
        session=previousSession;weighted=previousWeighted;total=previousTotal;
        if(!Number.isFinite(timestamp))return NaN;
        const day=Math.floor(timestamp/86400000);
        if(day!==session){session=day;weighted=0;total=0;}
        const price=typical(i),weight=volumeBasis()==='quote'?volume(i)/price:volume(i);
        if(Number.isFinite(weight)&&weight>0){weighted+=price*weight;total+=weight;}
        return total>0?weighted/total:NaN;
      };
    },
  };
  Object.assign(calculators,extend?.({bars:()=>bars,parameters,high,low,close,volume,typical,volumeBasis,range,average,extremes,ema,wilder,rsi,stoch})||{});

  const seriesCount={VOL:2,BOLL:3,MACD:3,STOCH:2,SUPER:2,DONCH:3,KELT:3,STOCHRSI:2,ADX:3};
  return {
    keys:Object.keys(calculators),
    reset(nextBars,nextCount){bars=nextBars;count=nextCount;entries.clear();},
    update(nextBars,nextCount,from){
      bars=nextBars;count=nextCount;
      for(const entry of entries.values())entry.dirty=Math.min(entry.dirty,from);
    },
    get(key){
      if(!Object.hasOwn(calculators,key))return undefined;
      let entry=entries.get(key);
      if(!entry){
        entry={compute:calculators[key](),series:Array.from({length:seriesCount[key]||1},()=>[]),dirty:0};
        entries.set(key,entry);
      }
      const {compute,series}=entry;
      if(series.length===1){
        for(let i=entry.dirty;i<count;i++)series[0][i]=compute(i);
      }else{
        for(let i=entry.dirty;i<count;i++){
          const values=compute(i);
          for(let k=0;k<series.length;k++)series[k][i]=values[k];
        }
      }
      entry.dirty=count;
      return series;
    }
  };
}

