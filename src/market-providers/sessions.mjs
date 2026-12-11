import {marketError} from './policy.mjs';
const formats=new Map();
export function zonedParts(time,timeZone='UTC'){let f=formats.get(timeZone);try{if(!f){f=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',weekday:'short'});formats.set(timeZone,f);}return Object.fromEntries(f.formatToParts(time).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));}catch{throw marketError('DATA');}}
export function parseTime(value,timeZone='UTC'){
 if(typeof value==='number'||/^\d+(?:\.\d+)?$/.test(String(value))){const n=Number(value);return Math.round(Math.abs(n)<1e11?n*1000:n);}
 const text=String(value).trim();if(/(?:Z|[+-]\d\d:\d\d)$/i.test(text))return Date.parse(text);
 const m=/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(text);if(!m)return NaN;
 const target=Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0));let utc=target;
 // Resolve exchange wall time with the offset in effect on that date (DST).
 for(let i=0;i<3;i++){const p=zonedParts(utc,timeZone),wall=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);const diff=target-wall;if(!diff)break;utc+=diff;}
 const p=zonedParts(utc,timeZone);if(+p.year!==+m[1]||+p.month!==+m[2]||+p.day!==+m[3]||+p.hour!==+(m[4]||0)||+p.minute!==+(m[5]||0))return NaN;return utc;
}
export function sessionInfo(symbol,{assetClass='stock',timeZone='UTC',exchange='',holidayDates=[],historyNote=''}={}){return {symbol,assetClass,timeZone,exchange,holidayDates:[...holidayDates],historyNote,regular:(assetClass==='stock'||assetClass==='etf')&&['America/New_York','US/Eastern'].includes(timeZone)?{open:570,close:960}:null,calendar:'provider bars only; holidays are never fabricated'};}
export function sessionKind(time,session){if(!session.regular)return 'regular';const p=zonedParts(time,session.timeZone),date=p.year+'-'+p.month+'-'+p.day;if(['Sat','Sun'].includes(p.weekday)||session.holidayDates.includes(date))return 'closed';const m=+p.hour*60+(+p.minute);return m<session.regular.open?'pre':m>=session.regular.close?'post':'regular';}
export function selectSession(rows,session,{extended=true}={}){return rows.filter(b=>extended||sessionKind(b.time,session)==='regular');}
