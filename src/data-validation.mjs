export function validateCandleValues(time,open,high,low,close,volume){
  const validPrice=Number.isFinite(open) && Number.isFinite(high) && Number.isFinite(low) && Number.isFinite(close);
  if(!Number.isSafeInteger(time) || Math.abs(time)>8.64e15 || !validPrice || !Number.isFinite(volume)
    || volume<0 || low>Math.min(open,close) || high<Math.max(open,close))throw RangeError('Invalid OHLCV candle');
}
export function checkedCandle(bar){
  const {time,open,high,low,close,volume}=bar;
  validateCandleValues(time,open,high,low,close,volume);
  return {time,open,high,low,close,volume};
}

// Hosts own the evidence URL. Never turn an arbitrary message into executable
// navigation in either the direct chart or the same-origin iframe renderer.
export function tradeSource(value){
  if(typeof value?.url!=='string'||typeof value.label!=='string'||!value.label.trim())return null;
  try{
    const url=new URL(value.url);
    if(url.protocol!=='https:'||url.username||url.password)return null;
    return {url:url.href,label:value.label.trim()};
  }catch{return null;}
}

export function checkedTrades(input){
  return input.map(({time,side,wallet,walletId,avatar,avatarUrl,image,price,amount,source})=>{
    if(!Number.isSafeInteger(time)||Math.abs(time)>8.64e15||!['buy','sell'].includes(side)||typeof wallet!=='string'||!wallet.trim()||!Number.isFinite(price)||price<=0||amount!=null&&(!Number.isFinite(amount)||amount<0))throw RangeError('Invalid trade');
    const record={time,side,wallet,avatar:typeof (avatar??avatarUrl??image)==='string'?(avatar??avatarUrl??image):undefined,price,amount};
    if(walletId!=null){
      if(typeof walletId!=='string'||!walletId.trim())throw RangeError('Invalid wallet ID');
      record.walletId=walletId.trim();
    }
    if(source!=null){
      record.source=tradeSource(source);
      if(!record.source)throw RangeError('Expected a labelled HTTPS trade source');
    }
    return record;
  });
}
