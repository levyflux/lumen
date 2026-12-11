// Adapters return ordinary Lumen SDK inputs, independent of the page and its UI.
export function poolSnapshot(data,avatarFor){
  return {
    label:'WETH / USDC',intervalMs:data.intervalMs,initialPanes:[],candles:data.candles,
    trades:data.trades.map(fill=>({
      time:fill.time,side:fill.side,price:fill.price,amount:fill.amount,
      wallet:[fill.nickname,fill.walletLabel,fill.label].find(value=>typeof value==='string'&&value.trim())?.trim()||fill.address.slice(0,6)+'…'+fill.address.slice(-4),
      walletId:'ethereum:'+fill.address,avatar:avatarFor?.(fill.address),
      source:{label:'Etherscan · Log '+fill.logIndex+' ↗',url:'https://etherscan.io/tx/'+fill.tx+'#eventlog'}
    }))
  };
}

export function perpetualSnapshot(data){
  return {
    label:data.symbol+' PERP',intervalMs:data.intervalMs,initialPanes:['OI','FUNDING'],candles:data.candles,
    metrics:{
      OI:{unit:data.symbol.replace(/USDT$/,''),points:data.oi},
      FUNDING:{unit:'%',points:data.funding.map(({time,value})=>({time,value}))}
    }
  };
}
