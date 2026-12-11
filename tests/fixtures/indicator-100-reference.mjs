import {formulaSources} from './indicator-100-sources.mjs';
// Independent worked fixtures, not generated from the production calculators.
// Default price rows: O=C, H=C+1, L=C-1, V=2, times one minute apart.
// Public formula references: official TradingView built-ins support index
// https://www.tradingview.com/support/folders/43000587405-built-in-indicators/
// Wilder: New Concepts in Technical Trading Systems (1978): RMA / RSI / ATR.
// Ehlers: Center of Gravity / zero-lag EMA; Chande: VHF / efficiency ratio.
// Every case below states its reduced arithmetic rather than a recorded output.
const fixture=(close,options={})=>({close,...options});
export const references={
 RMA:{data:fixture([100,101,102,103]),params:{period:3},expect:{value:{at:3,value:101+2/3,first:2}}}, // SMA seed101; alpha1/3.
 MCGINLEY:{data:fixture([10,12,14]),params:{period:2,k:1},expect:{value:{at:2,value:11+3/(2*(14/11)**4),first:1}}},
 ZLEMA:{data:fixture([100,101,102,103]),params:{period:3},expect:{value:{at:3,value:103,first:3}}}, // lag1 adjusted102,103,104 -> seed103.
 TWAP:{data:fixture([10,20,40],{minutes:[0,1,3]}),params:{},expect:{value:{at:2,value:50/3,first:0}}}, // hold10*1min+20*2min /3min.
 MEDIAN:{data:fixture([10,100,20]),params:{period:3},expect:{value:{at:2,value:20,first:2}}},
 ALLIGATOR:{data:fixture([100,101,102,103]),params:{jaw:3,teeth:2,lips:1,jawShift:3,teethShift:2,lipsShift:1},expect:{jaw:{at:2,value:101,first:2},teeth:{at:1,value:100.5,first:1},lips:{at:0,value:100,first:0}}},
 CHOPZONE:{data:fixture([10,11,12]),params:{ema:2,period:2},expect:{value:{at:2,value:4,first:2}}}, // angle atan((11.5-10.5)/12 *25*10/3)>5deg.
 CORREL:{data:fixture([100,101,102,103]),params:{period:3,lag:1},expect:{value:{at:3,value:1,first:3}}},
 LRSLOPE:{data:fixture([1,2,4]),params:{period:3},expect:{value:{at:2,value:1.5,first:2}}}, // Σ(x-x̄)y / Σ(x-x̄)^2 =3/2.
 BBTREND:{data:fixture([1,2,3]),params:{fast:2,slow:3,deviation:2},expect:{value:{at:2,value:40,first:2}}}, // abs lower diff - abs upper diff=1; /2.5*100.
 ER:{data:fixture([2,4,1,3]),params:{period:3},expect:{value:{at:3,value:1/7,first:3}}},
 VHF:{data:fixture([2,4,1,3]),params:{period:3},expect:{value:{at:3,value:3/7,first:3}}},
 ENVELOPES:{data:fixture([1,2,3]),params:{period:3,percent:10},expect:{upper:{at:2,value:2.2,first:2},lower:{at:2,value:1.8,first:2},middle:{at:2,value:2,first:2}}},
 STDERR:{data:fixture([1,2,4]),params:{period:3,multiplier:2},expect:{upper:{at:2,value:23/6+Math.sqrt(5)/3,first:2},lower:{at:2,value:23/6-Math.sqrt(5)/3,first:2},middle:{at:2,value:23/6,first:2}}}, // SSE=1/6; df1; leverage5/6; SE=√5/6.
 CKSTOP:{data:fixture([10,11,12]),params:{period:2,stopPeriod:2,multiplier:1},expect:{short:{at:2,value:11,first:2},long:{at:2,value:11,first:2}}},
 VSTOP:{data:fixture([10,11,12,9]),params:{period:2,multiplier:1},expect:{up:{at:2,value:10,first:1},down:{at:3,value:12,first:3}}}, // stop9→10; down gap TR4, ATR3 => new short12.
 CHANDELIER:{data:fixture([10,11,12]),params:{period:2,multiplier:1},expect:{long:{at:2,value:11,first:1},short:{at:2,value:12,first:1}}},
 CRSI:{data:fixture([10,11,12,13]),params:{rsiPeriod:1,streakPeriod:1,rankPeriod:2},expect:{value:{at:3,value:200/3,first:3}}}, // RSI100,streak RSI100,decreasing %ROC rank0.
 COPPOCK:{data:fixture([10,11,12,13]),params:{fast:1,slow:2,period:2},expect:{value:{at:3,value:((100/11+20)+2*(100/12+200/11))/3,first:3}}},
 KST:{data:fixture([10,11,12]),params:{roc1:1,roc2:1,roc3:1,roc4:1,sma1:1,sma2:1,sma3:1,sma4:1,signal:2},expect:{value:{at:2,value:1000/11,first:1},signal:{at:2,value:(100+1000/11)/2,first:2}}}, // weighted1+2+3+4=10; SMA signal (not EMA).
 STC:{data:fixture([1,2,3,2,1,3]),params:{fast:1,slow:2,period:2,alpha:.5},expect:{value:{at:5,value:50,first:3}}}, // MACD .5,.5,-1/6,-7/18,29/54; K0,0,0,100; smooth0,0,0,50; second K100 ->50.
 COG:{data:fixture([1,2,3,4]),params:{period:3},expect:{value:{at:3,value:-16/9,first:2},signal:{at:3,value:-5/3,first:3}}},
 SMI:{data:fixture([10,11,12]),params:{period:3,smooth:1,signal:1},expect:{value:{at:2,value:50,first:2},signal:{at:2,value:50,first:2}}}, // range4,distance1 =>200/4.
 RCI:{data:fixture([1,1,2]),params:{period:3},expect:{value:{at:2,value:50*Math.sqrt(3),first:2}}}, // ties ranks(.5,.5,2), cov1.5 /sqrt(2*1.5).
 ACCEL:{data:fixture([10,11,13]),params:{fast:1,slow:2,period:2},expect:{value:{at:2,value:.25,first:2}}}, // AO .5,1; subtract .75.
 PMO:{data:fixture([1,2,4,8]),params:{first:2,second:2,signal:1},expect:{value:{at:3,value:1000,first:3},signal:{at:3,value:1000,first:3}}}, // ROC100, custom smoothing2/n; x10.
 RSIDIV:{data:fixture([10,9,8,10,7,10]),params:{period:2,left:1,right:1},expect:{bull:{at:5,value:1,first:3},bear:{at:5,value:0,first:3}}}, // lows8→7; RSI0→22.22, only confirmed at5.
 ADRBARS:{data:fixture([10,11,12],{open:[9,12,10]}),params:{period:3},expect:{value:{at:2,value:2,first:2}}},
 ADR:{data:fixture([10,11,18,30],{high:[11,14,20,31],low:[9,8,16,29],days:[0,0,1,2]}),params:{period:2},expect:{value:{at:3,value:5,first:3}}}, // completed day ranges6,4; current day excluded.
 MASS:{data:fixture([10,11,12,13]),params:{ema:2,period:2},expect:{value:{at:3,value:2,first:3}}}, // range2/doubleEMA2=1, sum2.
 RVOLAT:{data:fixture([10,12,10,14]),params:{period:2,smooth:2},expect:{value:{at:3,value:90,first:2}}}, // std1,1,2; upEMA1.5/downEMA1/6.
 STDDEV:{data:fixture([1,2,3]),params:{period:3},expect:{value:{at:2,value:Math.sqrt(2/3),first:2}}},
 ULCER:{data:fixture([10,8,9]),params:{period:2},expect:{value:{at:2,value:10*Math.sqrt(2),first:2}}}, // drawdown squares400,0 ->RMS√200.
 CHAIKINV:{data:fixture([10,10],{high:[11,12],low:[9,8]}),params:{ema:1,period:1},expect:{value:{at:1,value:100,first:1}}},
 KLINGER:{data:fixture([10,11,12]),params:{fast:1,slow:2,signal:1},expect:{value:{at:2,value:-500/9,first:1},signal:{at:2,value:-500/9,first:1}}}, // VF0,-200,-800/3; slowEMA=-1900/9.
 NETVOL:{data:fixture([10,12,11],{volume:[2,3,4]}),params:{},expect:{value:{at:2,value:-4,first:1}}},
 PVO:{data:fixture([10,10,10],{volume:[2,4,6]}),params:{fast:1,slow:2,signal:1},expect:{value:{at:2,value:20,first:1},signal:{at:2,value:20,first:1},histogram:{at:2,value:0,first:1}}},
 PVT:{data:fixture([10,12,6],{volume:[2,3,4]}),params:{},expect:{value:{at:2,value:-1.4,first:0}}}, // .2*3 -.5*4.
 ROLLVWAP:{data:fixture([10,20,40],{volume:[1,3,2],minutes:[0,1,3]}),params:{minutes:2},expect:{value:{at:1,value:17.5,first:0}}}, // strict open-left horizon; at3min only40 remains.
 VWRSI:{data:fixture([10,12,11],{volume:[1,2,4]}),params:{period:2},expect:{value:{at:2,value:50,first:2}}}, // weighted gain4,loss4 ->50 (ordinary RSI=66.67).
 VINDEX:{data:fixture([10,11,9.9],{volume:[2,1,3]}),params:{initial:1000},expect:{nvi:{at:2,value:1100,first:0},pvi:{at:2,value:900,first:0}}},
 RVOLTIME:{data:fixture([10,10,10],{volume:[2,4,9],days:[0,2,5]}),params:{days:2},expect:{value:{at:2,value:3,first:2}}}, // prior observed UTC slots2,4; missing days not fabricated.
 FRACTALS:{data:fixture([1,3,2,4,1],{high:[1,3,2,4,1],low:[.5,2.5,1.5,3.5,.5]}),params:{left:1,right:1},expect:{high:{at:2,value:3,first:2},low:{at:3,value:1.5,first:3}}},
 AUTOFIB:{data:fixture([1,3,2,4,1],{high:[1,3,2,4,1],low:[.5,2.5,1.5,3.5,.5]}),params:{left:1,right:1},expect:{high:{at:3,value:3,first:3},r786:{at:3,value:1.5+.786*1.5,first:3},r618:{at:3,value:1.5+.618*1.5,first:3},r5:{at:3,value:2.25,first:3},r382:{at:3,value:1.5+.382*1.5,first:3},r236:{at:3,value:1.5+.236*1.5,first:3},low:{at:3,value:1.5,first:3}}},
 DONCHWIDTH:{data:fixture([10,11,12]),params:{period:3},expect:{value:{at:2,value:400/11,first:2}}}
};

// Link each worked fixture to its formula source; arithmetic remains hand-written above.
for(const [id,fixture] of Object.entries(references))fixture.source=formulaSources[id];
