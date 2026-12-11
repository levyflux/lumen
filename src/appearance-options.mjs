export const APPEARANCE_VERSION=2;
export const APPEARANCE_DEFAULTS=Object.freeze({
 symbol:Object.freeze({style:'candles',upBody:null,downBody:null,upBorder:null,downBorder:null,upWick:null,downWick:null,body:true,border:false,wick:true}),
 status:Object.freeze({symbol:true,ohlc:true,change:true,indicators:true,volume:true}),
 scales:Object.freeze({mode:'auto',invert:false,lastPrice:'value-countdown',indicatorChips:true,timeFormat:'24h',timezone:'UTC'}),
 canvas:Object.freeze({background:'solid',color:null,gradientColor:null,horizontalGrid:true,verticalGrid:false,gridColor:null,crosshairStyle:'dashed',crosshairColor:null,watermark:false,fontSize:11}),
 wallet:Object.freeze({avatarSize:'M',amounts:true,whaleUsd:null})
});
export const APPEARANCE_FIELDS={
 symbol:{style:['candles','hollow','bars','line','area','heikin-ashi'],upBody:'color',downBody:'color',upBorder:'color',downBorder:'color',upWick:'color',downWick:'color',body:'boolean',border:'boolean',wick:'boolean'},
 status:{symbol:'boolean',ohlc:'boolean',change:'boolean',indicators:'boolean',volume:'boolean'},
 scales:{mode:['auto','log','percent','indexed'],invert:'boolean',lastPrice:['value','value-countdown','off'],indicatorChips:'boolean',timeFormat:['12h','24h'],timezone:['UTC','local']},
 canvas:{background:['solid','gradient'],color:'color',gradientColor:'color',horizontalGrid:'boolean',verticalGrid:'boolean',gridColor:'color',crosshairStyle:['solid','dashed','dotted'],crosshairColor:'color',watermark:'boolean',fontSize:[10,14]},
 wallet:{avatarSize:['S','M','L'],amounts:'boolean',whaleUsd:[0,1e15]}
};
const fail=(path,message)=>{const error=TypeError('appearance.'+path+': '+message);error.path='$.appearance.'+path;throw error;};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
export function appearanceOptions(patch={},base=APPEARANCE_DEFAULTS){
 if(!plain(patch))fail('','expected object');
 const out=structuredClone(base);
 for(const [group,fields]of Object.entries(patch)){
  if(!Object.hasOwn(APPEARANCE_FIELDS,group))fail(group,'unknown section');if(!plain(fields))fail(group,'expected object');
  for(const [key,value]of Object.entries(fields)){
   const rule=APPEARANCE_FIELDS[group][key],path=group+'.'+key;
   if(!Object.hasOwn(APPEARANCE_FIELDS[group],key))fail(path,'unknown option');
   if(rule==='boolean'&&typeof value!=='boolean')fail(path,'expected boolean');
   if(rule==='color'&&value!==null&&(typeof value!=='string'||!/^#[a-f\d]{6}(?:[a-f\d]{2})?$/i.test(value)))fail(path,'expected #RRGGBB, #RRGGBBAA or null');
   if(Array.isArray(rule)){
    if(typeof rule[0]==='number'){if(!(key==='whaleUsd'&&value===null)&&(!Number.isFinite(value)||value<rule[0]||value>rule[1]||key==='fontSize'&&!Number.isInteger(value)))fail(path,'number outside range');}
    else if(!rule.includes(value))fail(path,'unsupported value');
   }
   out[group][key]=value;
  }
 }
 if(patch.symbol?.style==='hollow'&&!Object.hasOwn(patch.symbol,'border'))out.symbol.border=true;
 return out;
}
export function migrateAppearance(record){
 if(record?.version===2||record?.version===1&&record.appearance)return appearanceOptions(record.appearance);
 // Keep v1 theme/palette inheritance with the existing workspace controller;
 // baking those tokens into candle overrides would break later palette changes.
 return appearanceOptions();
}
export function readAppearance(storage,key){try{const raw=storage?.getItem(key);if(raw)return migrateAppearance(JSON.parse(raw));}catch{}return undefined;}
export function saveAppearance(storage,key,value){storage?.setItem(key,JSON.stringify({version:APPEARANCE_VERSION,appearance:appearanceOptions(value)}));}
export const appearanceJSONSchema={type:'object',additionalProperties:false,properties:Object.fromEntries(Object.entries(APPEARANCE_FIELDS).map(([group,fields])=>[group,{type:'object',additionalProperties:false,properties:Object.fromEntries(Object.entries(fields).map(([key,rule])=>[key,rule==='boolean'?{type:'boolean'}:rule==='color'?{type:['string','null'],pattern:'^#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?$'}:typeof rule[0]==='number'?{type:key==='whaleUsd'?['number','null']:'integer',minimum:rule[0],maximum:rule[1]}:{type:'string',enum:rule}]))}]))};
