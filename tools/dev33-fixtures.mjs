// Synthetic quotes in integer pipettes. Volatility follows UTC session hours.
export function providerFixture33(symbol,endTime,count=80){
 const fx=symbol==='EUR/USD',last=Math.floor(endTime/60000)*60000;
 let state=(last/60000-count)>>>0,previous=108000;
 function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
 const values=Array.from({length:count},(_,i)=>{
  const date=new Date(last-(count-1-i)*60000),datetime=date.toISOString().slice(0,19).replace('T',' ');
  if(!fx){
   const open=180+i*.03+Math.sin(i/3);
   return {datetime,open:String(open),high:String(open+.3),low:String(open-.2),close:String(open+(i%3===0?-.1:.1)),volume:String(1000+i)};
  }
  const hour=date.getUTCHours(),volatility=hour<7?3:hour<12?8:hour<17?12:hour<21?7:3;
  const open=previous,close=open+Math.round((random()+random()-1)*volatility);
  previous=close;
  const high=Math.max(open,close)+1+Math.floor(random()*3),low=Math.min(open,close)-1-Math.floor(random()*3);
  const quote=ticks=>(ticks/100000).toFixed(5);
  return {datetime,open:quote(open),high:quote(high),low:quote(low),close:quote(close),volume:'0'};
 });
 return {meta:{symbol:fx?'EUR/USD':'AAPL',exchange:fx?'FX':'NASDAQ',exchange_timezone:fx?'UTC':'America/New_York',type:fx?'Physical Currency':'Common Stock'},values};
}
