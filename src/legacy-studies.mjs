// Compatibility calculators preserve pre-rc.15 study controls. Public extended
// definitions use the parameterized implementations in indicator-extended.mjs.
export function legacyCalculators({bars:readBars,parameters,high,low,close,volume,typical,volumeBasis,range,average,extremes,ema,wilder,rsi,stoch}){
 return {
    ROC:()=>i=>i>=12?100*(close(i)/close(i-12)-1):NaN,
    SUPER:()=>{
      const smooth=wilder(10);
      let at=-1,upper,lower,bullish=false,previousUpper,previousLower,previousBullish=false;
      return i=>{
        const atr=smooth(i,range(i));
        if(i<9)return [NaN,NaN];
        if(i!==at){at=i;previousUpper=upper;previousLower=lower;previousBullish=bullish;}
        const midpoint=(high(i)+low(i))/2,basicUpper=midpoint+3*atr,basicLower=midpoint-3*atr;
        upper=i===9||basicUpper<previousUpper||close(i-1)>previousUpper?basicUpper:previousUpper;
        lower=i===9||basicLower>previousLower||close(i-1)<previousLower?basicLower:previousLower;
        bullish=i>9&&(previousBullish?close(i)>=lower:close(i)>upper);
        return bullish?[lower,NaN]:[NaN,upper];
      };
    },
    DONCH:()=>i=>{
      const [upper,lower]=extremes(high,low,i,20);
      return [upper,(upper+lower)/2,lower];
    },
    KELT:()=>{
      const midpoint=ema(20),atr=wilder(20);
      return i=>{
        const center=midpoint(i,close(i)),width=2*atr(i,range(i));
        return [center+width,center,center-width];
      };
    },
    STOCHRSI:()=>{
      const readRsi=rsi(),rsiValues=[],rawValues=[],kValues=[];
      const rsiAt=i=>rsiValues[i],rawAt=i=>rawValues[i],kAt=i=>kValues[i];
      return i=>{
        const value=rsiValues[i]=readRsi(i);
        const [max,min]=extremes(rsiAt,rsiAt,i,14);
        rawValues[i]=max===min?50:100*(value-min)/(max-min);
        const k=kValues[i]=average(rawAt,i,3);
        return [k,average(kAt,i,3)];
      };
    },
    CCI:()=>i=>{
      if(i<19)return NaN;
      const mean=average(typical,i,20),first=typical(i-19);
      let deviation=0,flat=true;
      for(let j=i-19;j<=i;j++){
        const price=typical(j);
        flat&&=price===first;
        deviation+=Math.abs(price-mean);
      }
      return flat?0:(typical(i)-mean)/(.015*(deviation/20));
    },
    MFI:()=>i=>{
      if(i<14)return NaN;
      let positive=0,negative=0;
      for(let j=i-13;j<=i;j++){
        const price=typical(j),flow=Math.sign(price-typical(j-1))*
          (volumeBasis()==='quote'?volume(j):price*volume(j));
        if(!Number.isFinite(flow))return NaN;
        positive+=Math.max(0,flow);
        negative+=Math.max(0,-flow);
      }
      return positive===0&&negative===0?50:100*positive/(positive+negative);
    },
    WR:()=>i=>stoch(i)-100,
    ADX:()=>{
      const range14=wilder(14),up14=wilder(14),down14=wilder(14),adx=wilder(14);
      return i=>{
        const up=high(i)-high(i-1),down=low(i-1)-low(i);
        const atr=range14(i,i?range(i):NaN);
        const positive=up14(i,i?(up>0&&up>down?up:0):NaN);
        const negative=down14(i,i?(down>0&&down>up?down:0):NaN);
        const plus=atr===0?0:100*positive/atr,minus=atr===0?0:100*negative/atr;
        const total=plus+minus,dx=total===0?0:100*Math.abs(plus-minus)/total;
        return [adx(i,dx),plus,minus];
      };
    }
 };
}
