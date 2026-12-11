// The single import/export boundary drops unknown fields, never merges prototypes.
const finite=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
export const TAB_NOTE='提醒仅在此标签页打开时触发 / Alerts only fire while this tab is open';
export const WEBHOOK_NOTE='请求从此浏览器发送；URL 和模板保存在本地，端点将收到提醒数据。不要在 URL 中放置无法承受泄露的秘密。仅在此标签页打开时有效。';
export function alertOptions(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw TypeError('Invalid alert options');
 const out={kind:input.kind||'price',mode:input.mode||(input.kind&&input.kind!=='price'?'close':'intrabar'),repeat:input.repeat===true,cooldown:input.cooldown??60000,tolerance:input.tolerance??0,toleranceUnit:input.toleranceUnit||'ticks',alarm:input.alarm===true,volume:input.volume??.5,maxRing:input.maxRing??120000};
 if(!['price','indicator','drawing'].includes(out.kind)||!['intrabar','close'].includes(out.mode)||!['ticks','percent'].includes(out.toleranceUnit))throw TypeError('Invalid alert kind/mode/tolerance');
 for(const [k,a,b]of [['cooldown',1000,86400000],['tolerance',0,10000],['volume',0,1],['maxRing',1000,600000]])if(!finite(out[k],a,b))throw TypeError('Invalid alert '+k);
 if(out.kind==='indicator'){
  const ref=r=>{if(!r||typeof r.id!=='string'||!/^[a-z][\w.-]{0,99}$/i.test(r.id))throw TypeError('Invalid indicator reference');const params={};for(const[k,v]of Object.entries(r.params||{})){if(['__proto__','prototype','constructor'].includes(k)||!['number','string','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))throw TypeError('Invalid indicator params');params[k]=v;}return {id:r.id,params,output:typeof r.output==='string'?r.output.slice(0,100):''};};
  out.left=input.left==='price'?'price':ref(input.left);out.right=typeof input.right==='number'&&Number.isFinite(input.right)?input.right:ref(input.right);
 }
 if(out.kind==='drawing'){if(!Number.isSafeInteger(input.drawing)||input.drawing<0)throw TypeError('Invalid drawing index');out.drawing=input.drawing;}
 if(input.webhook?.enabled){const w=input.webhook;let u;try{u=new URL(w.url);}catch{throw TypeError('Invalid webhook URL (endpoint redacted)');}if(u.username||u.password||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw TypeError('Webhook requires HTTPS or loopback HTTP');if(typeof w.template!=='string'||w.template.length>16384)throw TypeError('Invalid webhook template');out.webhook={enabled:true,url:u.href,template:w.template,contentType:w.contentType==='application/json'?'application/json':'text/plain',timeout:finite(w.timeout,100,30000)?w.timeout:5000,perMinute:finite(w.perMinute,1,60)?Math.floor(w.perMinute):5};}
 return out;
}
export function exportAlerts(rows,{includeSecrets=false}={}){return JSON.stringify({version:2,alerts:rows.map(r=>{const options=alertOptions(r.options);if(!includeSecrets)delete options.webhook;return {price:r.price,condition:r.condition,options};})},null,2);}
export function importAlerts(json){if(typeof json!=='string'||json.length>1048576)throw TypeError('Alert import exceeds 1 MB');let data;try{data=JSON.parse(json);}catch{throw TypeError('Invalid alert JSON');}if(data?.version!==2||!Array.isArray(data.alerts))throw TypeError('Expected alert schema version 2');return data.alerts.map(r=>{if(!r||!finite(r.price,Number.MIN_VALUE,Number.MAX_VALUE)||!['up','down','touch'].includes(r.condition))throw TypeError('Invalid alert level/condition');return {price:r.price,condition:r.condition,options:alertOptions(r.options)};});}
export function importScriptAlertSettings(json){
 // Reuse the same size/version check; scripts are references to locally saved source.
 importAlerts(json);const rows=JSON.parse(json).scripts??[];if(!Array.isArray(rows))throw TypeError('Invalid script alert list');return rows.map(r=>{if(!r||typeof r.key!=='string'||!r.key||r.key.length>128||!Number.isSafeInteger(r.condition)||r.condition<0||r.condition>=16||typeof r.enabled!=='boolean'||!['once','once_per_bar','once_per_bar_close'].includes(r.mode))throw TypeError('Invalid script alert reference');return {key:r.key,condition:r.condition,enabled:r.enabled,mode:r.mode,options:alertOptions(r.options)};});
}
