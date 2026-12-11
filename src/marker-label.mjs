import {formatVolume} from './volume-format.mjs';
export function markerTradeLabel(trades){
 if(!trades.length)return '';
 const usd=trades.every(t=>Number.isFinite(t.usd)&&t.usd>=0),amount=usd?trades.reduce((n,t)=>n+t.usd,0):trades.every(t=>t.quantity!==null&&Number.isFinite(Number(t.quantity))&&Number(t.quantity)>=0)?trades.reduce((n,t)=>n+Number(t.quantity),0):null;
 if(amount===null||!Number.isFinite(amount))return '';
 return (trades[0].side==='buy'?'B +':'S −')+(usd?'$':'')+formatVolume(amount);
}

export const markerAmountVisible=(mobile,whale,active)=>!mobile||!!whale||!!active;
