import {appearanceOptions,appearanceJSONSchema} from './appearance-options.mjs';
import {positionSize,DRAWING_COLORS} from './drawing-model.mjs';
const number={type:'number'},price={type:'number',exclusiveMinimum:0},text={type:'string',minLength:1,maxLength:200},time={type:'integer',minimum:0,maximum:8640000000000000},index={type:'integer',minimum:0};
const point={type:'array',prefixItems:[time,price],minItems:2,maxItems:2};
const params={type:'object',additionalProperties:{type:['number','string','boolean']},maxProperties:50};
const backtestFields={strategy:text,params,fees:{oneOf:[{type:'number',minimum:0,maximum:1},{type:'object',properties:{bps:{type:'number',minimum:0,maximum:10000}},required:['bps'],additionalProperties:false},{type:'object',properties:{fraction:{type:'number',minimum:0,maximum:1}},required:['fraction'],additionalProperties:false}]},slippage:{type:'number',minimum:0,maximum:9999.999999},initialCapital:price,size:price,periodsPerYear:price};
const advancedAlert={type:'object',maxProperties:30,additionalProperties:{}};
const definitions={
 'paper.modify':{fields:{id:text,price},required:['id','price']},'paper.undo':{},'paper.state':{readOnly:true},'paper.place':{fields:{order:{type:'object',additionalProperties:false,properties:{side:{type:'string',enum:['buy','sell']},type:{type:'string',enum:['market','limit','stop']},sizeMode:{type:'string',enum:['quantity','usd','percent']},quantity:price,price,leverage:{type:'number',minimum:1,maximum:100},tp:price,sl:price},required:['side','quantity']}},required:['order']},'paper.cancel':{fields:{id:text},required:['id']},'paper.close':{fields:{quantity:price}},'paper.reset':{fields:{initialBalance:price}},
 'watchlist.export':{readOnly:true,fields:{format:{type:'string',enum:['txt','csv','json']}}},'watchlist.import':{fields:{source:{type:'string',maxLength:4194304},format:{type:'string',enum:['txt','csv','json']},mode:{type:'string',enum:['merge','replace']}},required:['source']},
 'layout.export':{readOnly:true},'layout.import':{fields:{source:{type:'string',maxLength:4194304},mode:{type:'string',enum:['merge','replace']}},required:['source']},'layout.set':{fields:{preset:{type:'string',maxLength:50}},required:['preset']},
 'script.analyze':{readOnly:true,fields:{source:{type:'string',maxLength:1048576}},required:['source']},
 'alerts.create':{fields:{price,condition:{type:'string',enum:['up','down','touch']},options:advancedAlert},required:['price','options']},'alerts.configure':{fields:{id:text,options:advancedAlert},required:['id','options']},'alerts.export':{readOnly:true,fields:{includeSecrets:{type:'boolean'}}},'alerts.import':{fields:{json:{type:'string',maxLength:1048576},mode:{type:'string',enum:['merge','replace']}},required:['json']},
 'script.alerts.list':{readOnly:true},'script.alerts.set':{fields:{key:text,condition:{type:'integer',minimum:0,maximum:15},enabled:{type:'boolean'},mode:{type:'string',enum:['once_per_bar_close','once_per_bar','once']}},required:['key','condition','enabled']},
 'script.backtest':{fields:{key:text},required:['key']},
 'script.add':{fields:{source:{type:'string',minLength:1,maxLength:16384},inputs:params},required:['source']},'script.list':{readOnly:true},'script.remove':{fields:{key:text},required:['key']},
 replayStart:{fields:{time},required:['time']},replayStep:{},replayPlay:{fields:{speed:{type:'number',minimum:.1,maximum:10}}},replayPause:{},replayStop:{},
 backtest:{fields:backtestFields},sweep:{fields:{...backtestFields,grid:{type:'object',minProperties:1,maxProperties:2,additionalProperties:{type:'array',minItems:1,maxItems:1000,items:{type:['number','string','boolean']}}}},required:['grid']},
 getState:{readOnly:true},listCommands:{readOnly:true},
 setTimeframe:{fields:{interval:{type:'string',enum:['1s','1m','5m','15m','1h','4h','1d']}},required:['interval']},
 setRange:{fields:{bars:{type:'integer',minimum:1},end:index,from:time,to:time}},
 scrollToTime:{fields:{time},required:['time']},
 addIndicator:{fields:{id:text,params},required:['id']},removeIndicator:{fields:{key:text},required:['key']},updateIndicator:{fields:{key:text,params},required:['key','params']},
 drawLine:{fields:{kind:{type:'string',enum:['trendline','horizontal','ray','rectangle']},points:{type:'array',items:point,minItems:1,maxItems:2},color:{type:'string',enum:DRAWING_COLORS},style:{type:'string',enum:['solid','dashed']}},required:['kind','points']},
 removeDrawing:{fields:{index},required:['index']},
 placePosition:{fields:{side:{type:'string',enum:['long','short']},time,endTime:time,entry:price,tp:price,sl:price,account:price,risk:{type:'number',exclusiveMinimum:0,maximum:100}},required:['side','time','endTime','entry','tp','sl']},
 setAlert:{fields:{price,condition:{type:'string',enum:['up','down','touch']}},required:['price']},removeAlert:{fields:{id:text},required:['id']},
 setAppearance:{fields:{appearance:appearanceJSONSchema},required:['appearance']},
 setTheme:{fields:{theme:{type:'string',enum:['dark','light','default']}},required:['theme']},
 screenshot:{readOnly:true,fields:{type:{type:'string',enum:['image/png','image/jpeg','image/webp']},quality:{type:'number',minimum:0,maximum:1}}}
};
export const commandSchemas=Object.fromEntries(Object.entries(definitions).map(([cmd,d])=>[cmd,{$schema:'https://json-schema.org/draft/2020-12/schema','x-lumen-readOnly':!!d.readOnly,type:'object',properties:{cmd:{const:cmd},...d.fields},required:['cmd',...(d.required||[])],additionalProperties:false}]));
commandSchemas.setRange.oneOf=[{required:['bars'],not:{anyOf:[{required:['from']},{required:['to']}]}},{required:['from','to'],not:{anyOf:[{required:['bars']},{required:['end']}]}}];
commandSchemas.drawLine.allOf=[{if:{properties:{kind:{const:'horizontal'}}},then:{properties:{points:{minItems:1,maxItems:1}}},else:{properties:{points:{minItems:2,maxItems:2}}}}];
const error=(code,message,path='')=>({ok:false,error:{code,message,path}});
function invalid(message,path){const e=Error(message);e.path=path;throw e;}
function check(value,schema,path='$',depth=0){
 if(schema.oneOf){let matches=0;for(const variant of schema.oneOf)try{check(value,variant,path,depth+1);matches++;}catch{}if(matches!==1)invalid('Expected exactly one supported form',path);}
 if(depth>20)invalid('Maximum nesting exceeded',path);
 if(schema.const!==undefined&&value!==schema.const)invalid('Unexpected command',path);
 const actual=Array.isArray(value)?'array':value===null?'null':typeof value,types=Array.isArray(schema.type)?schema.type:[schema.type];
 if(schema.type&&!types.some(type=>type===actual||type==='integer'&&actual==='number'&&Number.isSafeInteger(value)))invalid('Expected '+types.join('|'),path);
 if(actual==='number'&&!Number.isFinite(value))invalid('Expected finite number',path);
 if(schema.enum&&!schema.enum.includes(value))invalid('Unsupported value',path);
 if(actual==='number'&&(schema.minimum!==undefined&&value<schema.minimum||schema.maximum!==undefined&&value>schema.maximum||schema.exclusiveMinimum!==undefined&&value<=schema.exclusiveMinimum))invalid('Number outside allowed range',path);
 if(actual==='string'&&(value.length<(schema.minLength||0)||value.length>(schema.maxLength||10000)))invalid('Invalid string length',path);
 if(actual==='array'){
  if(value.length<(schema.minItems||0)||value.length>(schema.maxItems||1000))invalid('Invalid array length',path);
  value.forEach((v,i)=>check(v,schema.prefixItems?.[i]||schema.items||{},path+'['+i+']',depth+1));
 }
 if(actual==='object'){
  if(Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)invalid('Expected plain JSON object',path);
  if(Object.keys(value).length<(schema.minProperties||0))invalid('Too few fields',path);
  if(Object.keys(value).length>(schema.maxProperties||100))invalid('Too many fields',path);
  for(const key of schema.required||[])if(!Object.hasOwn(value,key))invalid('Required field',path+'.'+key);
  for(const [key,v]of Object.entries(value)){
   if(['__proto__','constructor','prototype'].includes(key))invalid('Forbidden field',path+'.'+key);
   const child=schema.properties?.[key];if(!child&&schema.additionalProperties===false)invalid('Unknown field',path+'.'+key);
   if(typeof v==='function'||typeof v==='undefined'||typeof v==='symbol'||typeof v==='bigint')invalid('Expected JSON value',path+'.'+key);
   check(v,child||schema.additionalProperties||{},path+'.'+key,depth+1);
  }
 }
}
export function validateCommand(command){
 try{
  if(!command||!Object.hasOwn(definitions,command.cmd))return error('UNKNOWN_COMMAND','Unknown command','$.cmd');
  check(command,commandSchemas[command.cmd]);
  if(command.cmd==='setRange'&&!((command.bars!==undefined&&command.from===undefined&&command.to===undefined)||(command.bars===undefined&&command.end===undefined&&command.from!==undefined&&command.to>=command.from)))invalid('Use bars/end OR ordered from/to','$.bars');
  if(command.cmd==='drawLine'&&command.points.length!==(command.kind==='horizontal'?1:2))invalid('Incorrect anchor count','$.points');
  if(command.cmd==='placePosition'&&(command.endTime<=command.time||!positionSize(command.side,command.entry,command.tp,command.sl,command.account??10000,command.risk??1)))invalid('Invalid position prices/time/risk','$.tp');
  if(command.cmd==='setAppearance')appearanceOptions(command.appearance);
  return {ok:true,command:JSON.parse(JSON.stringify(command))};
 }catch(e){return error('VALIDATION',e.message,e.path||'$');}
}
export function createAgentExecutor({chart,state,scrollToTime,timeRange,closed=()=>false,readOnly=false,requestTimeframe}){
 let sequence=Promise.resolve();
 async function run(input){
  const validated=validateCommand(input);if(!validated.ok)return validated;const c=validated.command;
  if(closed())return error('DESTROYED','Chart is destroyed');
  if(readOnly&&!definitions[c.cmd].readOnly)return error('READ_ONLY','Mutation disabled','$.cmd');
  try{
   if(c.cmd!=='listCommands')try{await chart.ready;}catch{}if(closed())return error('DESTROYED','Chart is destroyed');let data;
   const book=()=>chart.drawings.export(),append=row=>{const b=book(),index=b.drawings.length;b.drawings.push(row);chart.drawings.import(b);return {index,row};};
   switch(c.cmd){
    case 'backtest':case 'sweep':{const {cmd,...options}=c;data=await (cmd==='backtest'?chart.backtest(options):chart.backtest.sweep(options));break;}
    case 'script.alerts.list':await chart.scripts.ready();data=chart.scripts.alerts.list();break;
    case 'script.alerts.set':data=await chart.scripts.alerts.set(c.key,c.condition,{enabled:c.enabled,...(c.mode?{mode:c.mode}:{})});break;
    case 'script.backtest':data=await chart.scripts.backtest(c.key);break;
    case 'script.add':{const key=chart.scripts.add(c.source,{inputs:c.inputs||{}});await chart.scripts.ready();data={key};break;}
    case 'script.analyze':data=await chart.scripts.analyze(c.source);break;
    case 'script.list':await chart.scripts.ready();data=chart.scripts.list();break;
    case 'script.remove':data={removed:await chart.scripts.remove(c.key)};break;
    case 'paper.modify':data=await chart.paper.modify(c.id,{price:c.price});break;
    case 'paper.undo':await chart.paper.undo();data=await chart.paper.state();break;
    case 'paper.state':data=await chart.paper.state();break;
    case 'paper.place':data=await chart.paper.place(c.order);break;
    case 'paper.cancel':data=await chart.paper.cancel(c.id);break;
    case 'paper.close':data=c.quantity===undefined?await chart.paper.closeAll():await chart.paper.close(c.quantity);break;
    case 'paper.reset':data=await chart.paper.reset(c.initialBalance===undefined?{}:{initialBalance:c.initialBalance});break;
    case 'watchlist.export':data=await chart.watchlist.export({format:c.format||'json'});break;
    case 'watchlist.import':data=await chart.watchlist.import(c.source,{format:c.format||'json',mode:c.mode||'merge'});break;
    case 'layout.export':case 'layout.import':case 'layout.set':if(!chart.layout)return error('NO_LAYOUT','Mount a layout host first','$.cmd');if(c.cmd==='layout.export')data=chart.layout.export();else if(c.cmd==='layout.import')data=await chart.layout.import(c.source,{mode:c.mode||'replace'});else {await chart.layout.setLayout(c.preset);data=chart.layout.state;}break;
    case 'getState':{data=state();data={...data,alerts:(data.alerts||[]).map(row=>{const copy=structuredClone(row);if(copy.options?.webhook)delete copy.options.webhook;return copy;})};break;}
    case 'replayStart':data=await chart.replay.start(c.time);break;
    case 'replayStep':data=await chart.replay.step();break;
    case 'replayPlay':data=await chart.replay.play(c.speed??1);break;
    case 'replayPause':data=await chart.replay.pause();break;
    case 'replayStop':data=await chart.replay.stop();break;
    case 'listCommands':data=JSON.parse(JSON.stringify(commandSchemas));break;
    case 'setTimeframe':if(!requestTimeframe&&(!chart.info||!chart.info.intervals.includes(c.interval)))return error('UNSUPPORTED_INTERVAL','Use a supported datafeed or host timeframe handler','$.interval');if(requestTimeframe)await requestTimeframe(c.interval);else await chart.setInterval(c.interval);data=state();break;
    case 'setRange':if(c.bars!==undefined)chart.setVisibleRange({bars:c.bars,end:c.end});else timeRange(c.from,c.to);data=state().range;break;
    case 'scrollToTime':scrollToTime(c.time);data=state().range;break;
    case 'addIndicator':data={key:chart.indicators.add(c.id,c.params||{})};await chart.indicators.ready?.();break;
    case 'removeIndicator':data={removed:chart.indicators.remove(c.key)};break;
    case 'updateIndicator':chart.indicators.update(c.key,c.params);data=chart.indicators.list();break;
    case 'drawLine':{const kind={trendline:'趋势线',horizontal:'水平线',ray:'射线',rectangle:'矩形'}[c.kind];data=append([kind,c.points[0],c.points[1]||[...c.points[0]],null,{color:c.color||'accent',style:c.style||'solid'}]);break;}
    case 'removeDrawing':{const b=book();if(c.index>=b.drawings.length)return error('NOT_FOUND','Drawing index not found','$.index');b.drawings.splice(c.index,1);chart.drawings.import(b);data={removed:true};break;}
    case 'placePosition':data=append([c.side==='long'?'多头仓位':'空头仓位',[c.time,c.entry],[c.endTime,c.entry],{tp:c.tp,sl:c.sl,account:c.account??10000,risk:c.risk??1}]);break;
    case 'alerts.create':data=await chart.alerts.createAdvanced({price:c.price,condition:c.condition,options:c.options});break;
    case 'alerts.configure':data=await chart.alerts.configure(c.id,c.options);break;
    case 'alerts.export':data=await chart.alerts.export({includeSecrets:c.includeSecrets===true});break;
    case 'alerts.import':data=await chart.alerts.import(c.json,{mode:c.mode||'merge'});break;
    case 'setAlert':data=chart.alerts.create(c.price,c.condition);if(!data)return error('NOT_READY','Wait for a real current price','$.price');break;
    case 'removeAlert':data={removed:chart.alerts.remove(c.id)};break;
    case 'setAppearance':await chart.applyOptions({appearance:c.appearance});data=c.appearance;break;
    case 'setTheme':chart.setTheme(c.theme);data={theme:c.theme};break;
    case 'screenshot':data=chart.screenshot(c.type,c.quality);break;
   }
   return {ok:true,data:JSON.parse(JSON.stringify(data??null))};
  }catch(e){return error('OPERATION_FAILED',e.message,'$');}
 }
 return command=>{const validated=validateCommand(command);if(!validated.ok)return Promise.resolve(validated);const job=sequence.then(()=>run(validated.command));sequence=job.then(()=>{},()=>{});return job;};
}
export const commandIsReadOnly=command=>!!definitions[command?.cmd]?.readOnly;
