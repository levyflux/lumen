// Independent closed-form fixture: O=C=100+i, H=C+1, L=C-1, V=2,
// i=0..199. Every rolling price window is an arithmetic progression:
// SMA=C-(n-1)/2; WMA=C-(n-1)/3; population variance=(n²-1)/12.
// SMA-seeded EMA of a linear ramp has lag (n-1)/2 exactly. Repeated
// EMA lags add, yielding DEMA/TEMA=C and TRIX=100/(C-22) at i=199.
// HMA20 uses floor(20/2)=10, floor(sqrt(20))=4 -> C-2/3.
// TR=2 including bar 0; +DM=1 from bar 1 -> +DI=50, -DI=0, DX=ADX=100.
// Typical price=C, rising MFI=100, CLV=0 -> CMF=ADL=0, OBV=2*i.
// Stoch14=100*14/15, WR=-100/15; constant RSI=100 -> StochRSI neutral50.
// CCI: mean deviation of {-9.5,...,9.5} is 5 -> 9.5/(.015*5).
// AO=SMA5(hl2)-SMA34(hl2)=(33-4)/2=14.5. UO's BP/TR=1/2.
// SAR has a separate short recurrence table below, NOT just an asymptotic test.
// Ichimoku midranges: C-(n-1)/2; raw spans are unshifted by design.
// Pivot uses DAILY timestamps for this fixture: previous H=C, L=C-2,
// previous close=C-1 -> P=C-1 and R/S offsets ±1/2/3.
// HV: returns ln((100+j)/(99+j)), j=180..199. Mean=ln(299/279)/20;
// sqrt(252 * sum((r-mean)^2)/19)*100 = 0.11254311204356388.
// Boll %B=.5+9.5/(4*sqrt(33.25)); bandwidth=400*sqrt(33.25)/289.5.
// Formula references (no test fetches): StockCharts ChartSchool's technical
// indicator/overlay reference, https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays
// Wilder: RSI/ATR/ADX and Parabolic SAR recurrence; Alan Hull's original HMA:
// https://alanhull.com/hull-moving-average ; annualization/sample variance:
// https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/historical-volatility
// Each pair below is [first finite index, expected value at index 199]. NaN
// remains NaN for the inactive Supertrend side, including after a direction flip.
export const reference={
 SMA:{value:[19,289.5]},EMA:{value:[19,289.5]},VWAP:{value:[0,199.5]},
 BOLL:{upper:[19,289.5+2*Math.sqrt(33.25)],lower:[19,289.5-2*Math.sqrt(33.25)],middle:[19,289.5]},
 RSI:{value:[14,100]},MACD:{macd:[25,7],signal:[33,7],histogram:[33,0]},
 VOL:{volume:[0,2],average:[19,2]},STOCH:{k:[13,280/3],d:[15,280/3]},ATR:{value:[13,2]},OBV:{value:[0,398]},
 WMA:{value:[19,299-19/3]},HMA:{value:[22,299-2/3]},DEMA:{value:[38,299]},TEMA:{value:[57,299]},VWMA:{value:[19,289.5]},
 KELT:{upper:[19,293.5],lower:[19,285.5],middle:[19,289.5]},DONCH:{upper:[19,300],lower:[19,279],middle:[19,289.5]},
 ICHIMOKU:{conversion:[8,295],base:[25,286.5],spanA:[25,290.75],spanB:[51,273.5],lagging:[0,299]},
 SUPER:{up:[16,293],down:[9,NaN]},SAR:{value:[1,295]},
 PIVOT:{pivot:[1,298],r1:[1,299],s1:[1,297],r2:[1,300],s2:[1,296],r3:[1,301],s3:[1,295],r4:[1,302],s4:[1,294],r5:[1,303],s5:[1,293]},
 STOCHRSI:{k:[29,50],d:[31,50]},CCI:{value:[19,9.5/(.015*5)]},WR:{value:[13,-100/15]},ROC:{value:[12,1200/287]},MOM:{value:[10,10]},AO:{value:[33,14.5]},TRIX:{value:[43,100/277]},UO:{value:[28,50]},
 ADX:{adx:[27,100],plus:[14,50],minus:[14,0]},AROON:{up:[25,100],down:[25,0]},HV:{value:[20,.11254311204356388]},
 BBMETRICS:{percentB:[19,.5+9.5/(4*Math.sqrt(33.25))],bandwidth:[19,400*Math.sqrt(33.25)/289.5]},MFI:{value:[14,100]},CMF:{value:[19,0]},ADL:{value:[0,0]}
};
